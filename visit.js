import { chooseText } from "./language.js";

const hour = 60 * 60 * 1000;
const siteUrl = document.querySelector('link[rel="canonical"]').href;

function nextSunday(now = new Date()) {
  // Korea Standard Time is UTC+9, so 2:00 PM in Daegu is 05:00 UTC.
  const koreaDate = new Date(now.getTime() + 9 * hour);
  const sunday = new Date(Date.UTC(koreaDate.getUTCFullYear(), koreaDate.getUTCMonth(), koreaDate.getUTCDate(), 5));
  const daysUntilSunday = (7 - sunday.getUTCDay()) % 7;
  sunday.setUTCDate(sunday.getUTCDate() + daysUntilSunday);
  if (sunday < now) sunday.setUTCDate(sunday.getUTCDate() + 7);
  return sunday;
}

function calendarTime(date) {
  return date.toISOString().replace(/[-:]|\.\d{3}/g, "");
}

function downloadGathering(start) {
  const startTime = calendarTime(start);
  const endTime = calendarTime(new Date(start.getTime() + 2 * hour));
  const name = chooseText("CREW Sunday English Worship", "CREW 주일 영어 예배");
  const location = chooseText("91 Technobuk-ro\\, Hyeonpung-eup\\, Daegu", "대구 달성군 현풍읍 테크노북로 91");
  const contents = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CREW Club DGIST//Sunday English Worship//EN",
    "BEGIN:VEVENT",
    "UID:" + startTime + "-crew-worship@geraldselasie.github.io",
    "DTSTAMP:" + calendarTime(new Date()),
    "DTSTART:" + startTime,
    "DTEND:" + endTime,
    "SUMMARY:" + name,
    "LOCATION:" + location,
    "URL:" + siteUrl + "#worship",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");

  const objectUrl = URL.createObjectURL(new Blob([contents], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = "crew-english-worship-" + start.toISOString().slice(0, 10) + ".ics";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export function initializeVisitTools() {
  const nextGathering = document.querySelector("#next-gathering");
  const date = nextGathering.querySelector("time");
  const calendar = document.querySelector("#add-calendar");
  const share = document.querySelector("#share-site");
  const shareStatus = document.querySelector("#share-status");
  const shareUrl = document.querySelector("#share-url");

  function updateDate(gathering = nextSunday()) {
    date.dateTime = gathering.toISOString();
    date.textContent = new Intl.DateTimeFormat(chooseText("en-GB", "ko-KR"), {
      timeZone: "Asia/Seoul",
      weekday: "long",
      month: "long",
      day: "numeric",
    }).format(gathering);
  }

  calendar.addEventListener("click", () => {
    const gathering = nextSunday();
    updateDate(gathering);
    downloadGathering(gathering);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) updateDate();
  });
  document.addEventListener("crewlanguagechange", () => {
    updateDate();
    shareStatus.textContent = "";
    shareUrl.hidden = true;
  });

  share.addEventListener("click", async () => {
    shareStatus.textContent = "";
    shareUrl.hidden = true;
    if (navigator.share) {
      try {
        await navigator.share({
          title: chooseText("Christmas 2026 · CREW Club DGIST", "2026 크리스마스 · CREW Club DGIST"),
          url: siteUrl,
        });
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(siteUrl);
        shareStatus.textContent = chooseText("Link copied.", "링크를 복사했어요.");
        return;
      } catch {
        // Show a selectable URL if the browser blocks clipboard access.
      }
    }
    shareStatus.textContent = chooseText("Copy this link to share the greeting.", "아래 링크를 복사해 크리스마스 인사를 전해 보세요.");
    shareUrl.value = siteUrl;
    shareUrl.hidden = false;
    shareUrl.focus();
    shareUrl.select();
  });

  updateDate();
  nextGathering.hidden = false;
  calendar.hidden = false;
  share.hidden = false;
}
