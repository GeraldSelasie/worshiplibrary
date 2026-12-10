import { backendReady, backendRequest } from "./backend.js";
import { chooseText, currentLanguage, initializeLanguage } from "./language.js";

const login = document.querySelector("#login-form");
const loginButton = login.querySelector("button");
const loginStatus = document.querySelector("#login-status");
const inbox = document.querySelector("#inbox");
const inboxStatus = document.querySelector("#inbox-status");
const list = document.querySelector("#inbox-list");
const refresh = document.querySelector("#refresh-inbox");
const more = document.querySelector("#more-inbox");
const logout = document.querySelector("#logout");
const pageSize = 25;

const messages = {
  setup: ["Connect the Supabase inbox in config.js to enable sign-in.", "로그인하려면 config.js에서 Supabase 받은 편지함을 연결하세요."],
  signingIn: ["Signing in…", "로그인 중…"],
  invalid: ["Sign-in failed. Check your email and password and try again.", "로그인할 수 없습니다. 이메일과 비밀번호를 확인한 뒤 다시 시도해 주세요."],
  denied: ["This account does not have access to the inbox.", "이 계정은 받은 편지함에 접근할 수 없습니다."],
  expired: ["Your session ended. Sign in again to view the inbox.", "로그인 세션이 종료되었습니다. 다시 로그인해 주세요."],
  loading: ["Loading messages…", "메시지를 불러오는 중…"],
  empty: ["There are no submissions yet.", "아직 받은 메시지가 없습니다."],
  retry: ["Couldn’t load the inbox. Please try again.", "받은 편지함을 불러오지 못했습니다. 다시 시도해 주세요."],
  signedOut: ["You’re signed out.", "로그아웃했습니다."],
};

let accessToken = null;
let expiryTimer;
let records = [];
let cursor = null;
let loginFeedback = backendReady ? null : "setup";
let inboxFeedback = null;

function showStatus(element, key) {
  const text = key ? chooseText(...messages[key]) : "";
  if (element.textContent !== text) element.textContent = text;
  element.dataset.state = ["invalid", "denied", "retry"].includes(key) ? "error" : "";
}

function renderInbox() {
  const formatDate = new Intl.DateTimeFormat(currentLanguage() === "ko" ? "ko-KR" : "en-GB", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Seoul",
  });
  const items = records.map((record) => {
    const item = document.createElement("li");
    const meta = document.createElement("div");
    const kind = document.createElement("strong");
    const date = document.createElement("time");
    const sender = document.createElement("h2");
    const message = document.createElement("p");
    meta.className = "inbox-meta";
    sender.className = "inbox-sender";
    message.className = "inbox-body";
    kind.textContent = record.kind === "prayer" ? chooseText("Prayer request", "기도 제목") : chooseText("Message to CREW", "CREW에 보내는 메시지");
    date.dateTime = record.created_at;
    date.textContent = `${formatDate.format(new Date(record.created_at))} KST`;
    sender.textContent = record.sender_name || chooseText("Anonymous", "익명");
    message.textContent = record.body;
    meta.append(kind, date);
    item.append(meta, sender, message);
    return item;
  });
  list.replaceChildren(...items);
  more.hidden = !cursor;
  showStatus(inboxStatus, inboxFeedback);
}

function clearInbox(feedback) {
  const token = accessToken;
  accessToken = null;
  clearTimeout(expiryTimer);
  records = [];
  cursor = null;
  inboxFeedback = null;
  loginFeedback = feedback;
  renderInbox();
  inbox.hidden = true;
  login.hidden = false;
  showStatus(loginStatus, loginFeedback);
  return token;
}

async function fetchInbox(older = false) {
  const token = accessToken;
  const query = new URLSearchParams({
    select: "id,created_at,kind,sender_name,body",
    order: "id.desc",
    limit: String(pageSize + 1),
  });
  if (older && cursor) query.set("id", `lt.${cursor}`);

  [refresh, more].forEach((button) => { button.disabled = true; });
  inboxFeedback = "loading";
  showStatus(inboxStatus, inboxFeedback);

  try {
    const response = await backendRequest(`/rest/v1/crew_inbox?${query}`, { token });
    if (accessToken !== token) return;
    if (response.status === 401 || response.status === 403) {
      clearInbox("expired");
      return;
    }
    if (!response.ok) throw new Error("Inbox could not be loaded.");
    const rows = await response.json();
    if (accessToken !== token) return;
    const page = rows.slice(0, pageSize);
    cursor = rows.length > pageSize ? page.at(-1).id : null;
    records = older ? [...records, ...page] : page;
    inboxFeedback = records.length ? null : "empty";
    renderInbox();
  } catch {
    if (accessToken !== token) return;
    inboxFeedback = "retry";
    showStatus(inboxStatus, inboxFeedback);
  } finally {
    if (accessToken === token) {
      [refresh, more].forEach((button) => { button.disabled = false; });
    }
  }
}

login.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!backendReady || loginButton.disabled) return;
  const credentials = { email: login.elements.email.value.trim(), password: login.elements.password.value };
  login.elements.password.value = "";
  loginButton.disabled = true;
  loginFeedback = "signingIn";
  showStatus(loginStatus, loginFeedback);
  let token;

  try {
    const result = await backendRequest("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: credentials,
    });
    if (!result.ok) throw new Error("Sign-in failed.");
    const session = await result.json();
    token = session.access_token;
    if (!token || !session.expires_in) throw new Error("Missing session.");

    const ownerResult = await backendRequest("/rest/v1/crew_inbox_owner?select=user_id", { token });
    if (!ownerResult.ok) throw new Error("Account access could not be verified.");
    const owners = await ownerResult.json();
    if (owners.length !== 1) {
      loginFeedback = "denied";
      showStatus(loginStatus, loginFeedback);
      revokeSession(token);
      return;
    }

    accessToken = token;
    expiryTimer = setTimeout(() => clearInbox("expired"), session.expires_in * 1000);
    loginFeedback = null;
    login.hidden = true;
    inbox.hidden = false;
    await fetchInbox();
    if (accessToken === token && document.activeElement === document.body) {
      refresh.focus();
    }
  } catch {
    if (token) revokeSession(token);
    loginFeedback = "invalid";
    showStatus(loginStatus, loginFeedback);
  } finally {
    loginButton.disabled = false;
  }
});

function revokeSession(token) {
  // The inbox is cleared locally before this network request.
  backendRequest("/auth/v1/logout?scope=local", { method: "POST", token }).catch(() => {});
}

refresh.addEventListener("click", () => fetchInbox());
more.addEventListener("click", () => fetchInbox(true));
logout.addEventListener("click", () => {
  const token = clearInbox("signedOut");
  login.elements.email.focus();
  if (token) revokeSession(token);
});
window.addEventListener("pagehide", () => {
  if (accessToken) clearInbox(null);
});
document.addEventListener("crewlanguagechange", () => {
  showStatus(loginStatus, loginFeedback);
  renderInbox();
});

loginButton.disabled = !backendReady;
document.documentElement.classList.add("interactive");
initializeLanguage();
