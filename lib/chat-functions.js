// The LLM server (address and key) comes with each message, so a change takes effect without a package reload.
const hljs = require('highlight.js');
const { canUseTools } = require('./model-tools');
const { settingsServer } = require('./llm-servers');

// a local server may need no key: then no header
const authHeader = (server) => (server.apiKey ? { 'Authorization': `Bearer ${server.apiKey}` } : {});

var mcpTools = null;
var chatDisplay = null;
var marked = null;
var DOMPurify = null;
var currentModel = null;
var cachedModels = null;
var chatObj = null;
var llmContextHistory = [{
  role: "system",
  content: "You are a helpful coding assistant with access to the user's Pulsar editor IDE."
}];

// ── helpers ──────────────────────────────────────────────────────────────────

function updateChatHistory(sender, markdownText) {
  if (!chatDisplay) return console.error('Chat display missing');
  const rawHtml = marked.parse(markdownText, { breaks: true });
  const safeHtml = DOMPurify.sanitize(rawHtml);
  const msg = document.createElement('div');
  msg.classList.add('message', sender.toLowerCase());
  msg.innerHTML = safeHtml;
  chatDisplay.appendChild(msg);
  msg.querySelectorAll('pre code').forEach(block => hljs.highlightElement(block));
  msg.scrollIntoView({ block: 'end' });
}

// Create a streaming div and return it + an append function.
// Tokens are appended as raw text; on finish() the full text is
// re-rendered through marked/DOMPurify so code blocks get highlighted.
function createStreamingMessage() {
  if (!chatDisplay) return null;
  const msg = document.createElement('div');
  msg.classList.add('message', 'assistant', 'streaming');
  chatDisplay.appendChild(msg);
  let accumulated = '';
  return {
    append(token) {
      accumulated += token;
      msg.textContent = accumulated;          // plain text while streaming
      msg.scrollIntoView({ block: 'end' });
    },
    finish() {
      msg.classList.remove('streaming');
      const rawHtml = marked.parse(accumulated, { breaks: true });
      msg.innerHTML = DOMPurify.sanitize(rawHtml);
      msg.querySelectorAll('pre code').forEach(block => hljs.highlightElement(block));
      msg.scrollIntoView({ block: 'end' });
      return accumulated;
    }
  };
}

async function getMcpTools(mcpClient) {
  if (!mcpClient) {
    // MCP server not yet connected — tools unavailable, but we can still chat
    return [];
  }
  if (mcpTools == null) {
    const { tools } = await mcpClient.listTools();
    mcpTools = tools.map(t => ({
      type: "function",
      function: {
        name:        t.name,
        description: t.description ?? "",
        parameters:  t.inputSchema
      }
    }));
  }
  return mcpTools;
}

// ── context history ───────────────────────────────────────────────────────────

function updateLlmContextHistory(inMessage) {
  // llama.cpp server does not like null content
  if (!Object.prototype.hasOwnProperty.call(inMessage, 'content')) {
    inMessage['content'] = "";
  }
  if (inMessage['content'] == null) {
    inMessage['content'] = "";
  }
  llmContextHistory.push(inMessage);
}

function clearContextHistory() {
  cancelChat();   // a running reply belongs to the chat that is being cleared
  llmContextHistory = [{
    role: "system",
    content: "You are a helpful coding assistant with access to the user's Pulsar editor IDE."
  }];
  mcpTools = null;   // also clear tool cache so it re-fetches on next call
}

function addToolResultToHistory(tc, toolResult) {
  // toolResult.content is an MCP array of { type, text } blocks — extract plain text
  const text = Array.isArray(toolResult.content)
    ? toolResult.content.map(c => c.text ?? '').join('\n')
    : String(toolResult.content ?? '');
  const newContext = {
    role: "tool",
    name: tc.function.name,
    content: toolResult.isError ? `[tool error] ${text}` : text,
    tool_call_id: tc.id
  };
  updateLlmContextHistory(newContext);
}

// ---- cancel (U3) ----
// One send is one run: { controller, history, partial, streamMsg, openToolCalls }. handleSendMessage makes it,
// callLLM keeps it up to date, and finishCancelledRun leaves a history the server accepts for the next message.
var activeRun = null;

// Stops the running reply or tool call. Returns false when nothing is running.
function cancelChat() {
  if (!activeRun || activeRun.controller.signal.aborted) return false;
  activeRun.controller.abort();
  return true;
}

function finishCancelledRun(run) {
  if (run.history !== llmContextHistory) return;   // the chat was cleared: nothing to complete
  // every tool call in the history needs an answer, or the server refuses the next message
  for (const tc of run.openToolCalls) {
    addToolResultToHistory(tc, { isError: true, content: 'Cancelled by the user. The tool may already have done some or all of its work.' });
  }
  updateLlmContextHistory({ role: "assistant", content: (run.partial + '\n[Cancelled by the user]').trim() });
  updateChatHistory('Tool', 'Cancelled.');
}

// ---- try again (U8) ----
// OpenRouter answers 402 when the requests still being billed fill the budget. That passes by itself, unlike used-up
// credits. Its Retry-After is also in the body, because a browser window may not be allowed to read the header.
const MAX_RETRIES = 3;
const DEFAULT_WAIT_S = 30;     // no Retry-After given
const LONGEST_WAIT_S = 300;

// Seconds to wait before the same request is sent again, or null when trying again is no use.
function retryWait(response, errBody, errMsg) {
  if (response.status !== 402) return null;
  const meta = errBody?.error?.metadata;
  if (meta?.reason !== 'in_flight_budget_exhausted' && !/in-flight requests/i.test(errMsg)) return null;
  const given = response.headers.get('retry-after') ?? meta?.headers?.['Retry-After'];
  const seconds = given == null || given === '' ? DEFAULT_WAIT_S : Number(given);
  if (!(seconds >= 0)) return DEFAULT_WAIT_S;
  return seconds <= LONGEST_WAIT_S ? seconds : null;
}

// Rejects as soon as the run is cancelled.
function pause(ms, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const stop = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener('abort', stop); resolve(); }, ms);
    signal.addEventListener('abort', stop, { once: true });
  });
}

// The response of the chat request, once the server accepts it.
async function requestReply(run, body) {
  const signal = run.controller.signal;
  for (let tries = 1; ; tries++) {
    const response = await fetch(run.server.url + '/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader(run.server)
      },
      body,
      signal,
    });
    if (response.ok) return response;

    let errMsg = response.statusText || '';
    let errBody = null;
    try {
      errBody = await response.json();
      errMsg = errBody?.error?.message || errBody?.message || JSON.stringify(errBody);
    } catch (_) {}
    const wait = tries > MAX_RETRIES ? null : retryWait(response, errBody, errMsg);
    if (wait === null) throw new Error(`HTTP ${response.status}${errMsg ? ': ' + errMsg : ''}`);
    updateChatHistory('Tool', `The server is still billing earlier requests. Trying again in ${wait} s (${tries} of ${MAX_RETRIES}).`);
    await pause(wait * 1000, signal);
  }
}

// ── main LLM call ─────────────────────────────────────────────────────────────

async function chatToLLM(message, mcpClient, pendingImages, run) {
  // Build content — plain string or multipart array when images are attached
  let content;
  if (pendingImages && pendingImages.length > 0) {
    content = [
      { type: "text", text: message },
      ...pendingImages.map(img => ({
        type: "image_url",
        image_url: { url: img.dataUrl }
      }))
    ];
  } else {
    content = message;
  }

  updateLlmContextHistory({ role: "user", content });
  mcpTools = null;   // U6: a server may have been started, stopped or turned off since the last message
  await callLLM(mcpClient, run);
}

async function callLLM(mcpClient, run) {
  const signal = run.controller.signal;
  const maxTokens = atom.config.get('pulsar-edit-mcp-server.maxTokens') || 4096;
  const availableTools = await getMcpTools(mcpClient);
  signal.throwIfAborted();
  run.partial = '';
  run.streamMsg = null;
  const requestData = {
    model: currentModel,
    messages: llmContextHistory,
    max_tokens: maxTokens,
    stream: true,
  };
  // Only include tools if MCP is connected — some models reject an empty tools array
  if (availableTools.length > 0) {
    requestData.tools = availableTools;
    requestData.tool_choice = 'auto';
  }

  try {
    const response = await requestReply(run, JSON.stringify(requestData));
    // ── SSE stream reader ────────────────────────────────────────────────────
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullContent = '';
    let toolCallsMap = {};       // id → { id, type, function: { name, arguments } }
    let streamMsg = null;        // lazy — only created once first text token arrives
    let finishReason = null;

    // eslint-disable-next-line no-constant-condition
    outer: while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      // SSE lines are separated by \n; a blank line ends an event
      const lines = buffer.split('\n');
      buffer = lines.pop();      // keep incomplete last line in buffer

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const payload = line.slice(6).trim();
        if (payload === '[DONE]') break outer;

        let chunk;
        try { chunk = JSON.parse(payload); } catch { continue; }

        const choice = chunk.choices?.[0];
        if (!choice) continue;
        finishReason = choice.finish_reason || finishReason;

        const delta = choice.delta || {};

        // Accumulate text tokens
        if (delta.content) {
          fullContent += delta.content;
          run.partial = fullContent;
          if (!streamMsg) streamMsg = run.streamMsg = createStreamingMessage();
          streamMsg?.append(delta.content);
        }

        // Accumulate streamed tool call deltas
        if (delta.tool_calls) {
          for (const tc of delta.tool_calls) {
            const idx = tc.index ?? 0;
            if (!toolCallsMap[idx]) {
              toolCallsMap[idx] = { id: tc.id || '', type: 'function', function: { name: '', arguments: '' } };
            }
            const entry = toolCallsMap[idx];
            if (tc.id) entry.id = tc.id;
            if (tc.function?.name) entry.function.name += tc.function.name;
            if (tc.function?.arguments) entry.function.arguments += tc.function.arguments;
          }
        }
      }
    }

    signal.throwIfAborted();

    // Finalise streaming text message
    if (streamMsg) {
      fullContent = streamMsg.finish();
      run.streamMsg = null;
    }

    // Build the assistant message for context history
    const toolCalls = Object.values(toolCallsMap);
    const assistantMsg = { role: "assistant", content: fullContent || "" };
    if (toolCalls.length > 0) assistantMsg.tool_calls = toolCalls;
    updateLlmContextHistory(assistantMsg);
    run.partial = '';
    run.openToolCalls = toolCalls.slice();

    // Execute tool calls and recurse
    if (toolCalls.length > 0) {
      for (const tc of toolCalls) {
        updateChatHistory('Tool', `🔧 \`${tc.function.name}\``);
        const args = JSON.parse(tc.function.arguments || "{}");
        const toolResult = await mcpClient.callTool({ name: tc.function.name, arguments: args }, undefined, { signal });
        signal.throwIfAborted();
        if (toolResult.isError) {
          const errText = Array.isArray(toolResult.content)
            ? toolResult.content.map(c => c.text ?? '').join('\n')
            : String(toolResult.content ?? '');
          updateChatHistory('Tool', `⚠️ Tool error: ${errText}`);
        }
        addToolResultToHistory(tc, toolResult);
        run.openToolCalls.shift();
      }
      return await callLLM(mcpClient, run);
    }

  } catch (error) {
    if (!signal.aborted) console.error('Error calling LLM API:', error);
    throw error;
  }
}

// ── models ────────────────────────────────────────────────────────────────────

async function fetchModels(server = settingsServer()) {
  // Always re-fetch — don't cache across settings changes
  const res = await fetch(server.url + '/v1/models', {
    headers: authHeader(server)
  });
  if (!res.ok) {
    let errMsg = res.statusText || '';
    try {
      const errBody = await res.json();
      errMsg = errBody?.error?.message || errBody?.message || JSON.stringify(errBody);
    } catch (_) {}
    throw new Error(`Model list failed — HTTP ${res.status}${errMsg ? ': ' + errMsg : ''}`);
  }
  const data = await res.json();
  cachedModels = data.data?.map(m => m.id) ?? [];
  toolSupport = new Map((data.data ?? []).map(m => [m.id, canUseTools(m)]));
  return cachedModels;
}

// U2: true / false for a model of the last list, null when its server does not say.
let toolSupport = new Map();
const modelToolSupport = (id) => toolSupport.get(id) ?? null;

// ── entry point ───────────────────────────────────────────────────────────────

async function handleSendMessage(inChatObj, inChatDisplay, inMarked, inDOMPurify, message, inModel, mcpClient, pendingImages, server = settingsServer()) {
  chatObj = inChatObj;
  chatObj.thinkingOnOff(true);
  currentModel = inModel;
  chatDisplay = inChatDisplay;
  marked = inMarked;
  DOMPurify = inDOMPurify;

  updateChatHistory('User', message);
  const run = { server, controller: new AbortController(), history: llmContextHistory, partial: '', streamMsg: null, openToolCalls: [] };
  activeRun = run;
  try {
    await chatToLLM(message, mcpClient, pendingImages, run);
  } catch (error) {
    if (run.streamMsg) run.streamMsg.finish();
    if (!run.controller.signal.aborted) throw error;   // a real error: the panel shows it
    finishCancelledRun(run);
  } finally {
    if (activeRun === run) activeRun = null;
    chatObj.thinkingOnOff(false);
  }
}

module.exports = {
  updateChatHistory,
  cancelChat,
  clearMcpTools: () => { mcpTools = null; },
  fetchModels,
  modelToolSupport,
  handleSendMessage,
  clearContextHistory
};
