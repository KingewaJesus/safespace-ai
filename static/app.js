const form = document.getElementById("chatForm");
const input = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const messagesEl = document.getElementById("messages");
const chatScroll = document.getElementById("chatScroll");
const welcomeEl = document.getElementById("welcome");
const clearButton = document.getElementById("clearChat");
const newChatButton = document.getElementById("newChat");
const sidebar = document.getElementById("sidebar");
const menuToggle = document.getElementById("menuToggle");
const sidebarClose = document.getElementById("sidebarClose");
const drawerBackdrop = document.getElementById("drawerBackdrop");

let conversation = [];
let busy = false;

function openDrawer() {
  if (!sidebar || !drawerBackdrop || !menuToggle) return;
  sidebar.classList.add("open");
  drawerBackdrop.classList.add("open");
  menuToggle.setAttribute("aria-expanded", "true");
}

function closeDrawer() {
  if (!sidebar || !drawerBackdrop || !menuToggle) return;
  sidebar.classList.remove("open");
  drawerBackdrop.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
}

function updateSendState() {
  if (!sendButton || !input) return;
  sendButton.disabled = busy || input.value.trim().length === 0;
  sendButton.classList.toggle("is-busy", busy);
}

function scrollToBottom() {
  if (chatScroll) {
    chatScroll.scrollTop = chatScroll.scrollHeight;
  }
}

function showConversation() {
  welcomeEl.style.display = "none";
  messagesEl.style.display = "flex";
}

function appendInlineBold(parent, text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      const strong = document.createElement("strong");
      strong.textContent = part.slice(2, -2);
      parent.appendChild(strong);
    } else if (part) {
      parent.appendChild(document.createTextNode(part));
    }
  }
}

function renderFormattedText(container, text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let listEl = null;
  let listType = null;
  let paragraphLines = [];

  function flushParagraph() {
    if (!paragraphLines.length) return;
    const p = document.createElement("p");
    paragraphLines.forEach((line, idx) => {
      if (idx > 0) p.appendChild(document.createElement("br"));
      appendInlineBold(p, line);
    });
    container.appendChild(p);
    paragraphLines = [];
  }

  function flushList() {
    if (!listEl) return;
    container.appendChild(listEl);
    listEl = null;
    listType = null;
  }

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const bulletMatch = line.match(/^\s*[-*•]\s+(.+)$/);
    const orderedMatch = line.match(/^\s*\d+\.\s+(.+)$/);

    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }

    if (bulletMatch) {
      flushParagraph();
      if (listType !== "ul") {
        flushList();
        listEl = document.createElement("ul");
        listType = "ul";
      }
      const li = document.createElement("li");
      appendInlineBold(li, bulletMatch[1]);
      listEl.appendChild(li);
      continue;
    }

    if (orderedMatch) {
      flushParagraph();
      if (listType !== "ol") {
        flushList();
        listEl = document.createElement("ol");
        listType = "ol";
      }
      const li = document.createElement("li");
      appendInlineBold(li, orderedMatch[1]);
      listEl.appendChild(li);
      continue;
    }

    flushList();
    paragraphLines.push(line);
  }

  flushParagraph();
  flushList();
}

function addMessage(role, content, options = {}) {
  showConversation();
  const article = document.createElement("article");
  article.className = `message ${role}${options.isError ? " error" : ""}`;

  const speaker = document.createElement("span");
  speaker.className = "speaker";
  speaker.textContent = role === "user" ? "YOU" : "SAFESPACE AI";

  const body = document.createElement("div");
  body.className = "message-body";
  renderFormattedText(body, content);

  article.append(speaker, body);

  if (options.onRetry) {
    const retryBtn = document.createElement("button");
    retryBtn.type = "button";
    retryBtn.className = "retry-btn";
    retryBtn.textContent = "Try again";
    retryBtn.addEventListener("click", () => {
      article.remove();
      options.onRetry();
    });
    article.appendChild(retryBtn);
  }

  messagesEl.appendChild(article);
  scrollToBottom();
  return article;
}

function createTypingIndicator() {
  const typing = document.createElement("div");
  typing.className = "typing";

  const dots = document.createElement("span");
  dots.className = "typing-dots";
  dots.setAttribute("aria-hidden", "true");
  dots.append(
    document.createElement("span"),
    document.createElement("span"),
    document.createElement("span")
  );

  const label = document.createElement("span");
  label.textContent = "SafeSpace AI is thinking…";

  typing.append(dots, label);
  return typing;
}

function setBusy(value) {
  busy = value;
  input.disabled = value;
  updateSendState();
}

async function requestAssistantReply() {
  setBusy(true);
  const typing = createTypingIndicator();
  messagesEl.appendChild(typing);
  scrollToBottom();

  try {
    // Only the current in-memory conversation is sent; no browser persistence.
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: conversation.slice(-16) })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Unable to respond.");
    conversation.push({ role: "assistant", content: data.reply });
    typing.remove();
    addMessage("assistant", data.reply);
  } catch (error) {
    typing.remove();
    const message = error.message || "Please try again.";
    addMessage(
      "assistant",
      `I'm sorry, I couldn't connect just now. ${message} If your concern is urgent, please contact a qualified person or local emergency service directly.`,
      {
        isError: true,
        onRetry: () => {
          if (!busy && conversation.length > 0) {
            requestAssistantReply();
          }
        }
      }
    );
  } finally {
    setBusy(false);
    input.focus();
  }
}

async function sendMessage(text) {
  const clean = text.trim();
  if (!clean || busy) return;
  closeDrawer();
  conversation.push({ role: "user", content: clean });
  addMessage("user", clean);
  input.value = "";
  input.style.height = "auto";
  updateSendState();
  await requestAssistantReply();
}

function resetChat() {
  if (busy) return;
  conversation = [];
  messagesEl.replaceChildren();
  messagesEl.style.display = "none";
  welcomeEl.style.display = "block";
  input.value = "";
  input.style.height = "auto";
  updateSendState();
  closeDrawer();
  input.focus();
}

if (form) {
  form.addEventListener("submit", event => {
    event.preventDefault();
    sendMessage(input.value);
  });
}

if (input) {
  input.addEventListener("input", () => {
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 140)}px`;
    updateSendState();
  });

  input.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!sendButton.disabled) {
        form.requestSubmit();
      }
    }
  });
}

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => sendMessage(button.dataset.prompt));
});

if (clearButton) clearButton.addEventListener("click", resetChat);
if (newChatButton) newChatButton.addEventListener("click", resetChat);
if (menuToggle) menuToggle.addEventListener("click", openDrawer);
if (sidebarClose) sidebarClose.addEventListener("click", closeDrawer);
if (drawerBackdrop) drawerBackdrop.addEventListener("click", closeDrawer);

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeDrawer();
  }
});

updateSendState();
