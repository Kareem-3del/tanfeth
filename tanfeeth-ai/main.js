// One orchestrated moment: the reviewer's marks land on the sheet once it is on screen.
requestAnimationFrame(() => document.documentElement.classList.add("ready"));

// A clause and its margin note point at each other.
const linked = [...document.querySelectorAll(".sheet [data-n]")];
const light = (n, on) => linked.forEach((el) => el.classList.toggle("on", on && el.dataset.n === n));
linked.forEach((el) => {
  ["mouseenter", "focus"].forEach((e) => el.addEventListener(e, () => light(el.dataset.n, true)));
  ["mouseleave", "blur"].forEach((e) => el.addEventListener(e, () => light(el.dataset.n, false)));
});

// The request opens in the visitor's own mail app; nothing is sent from this page.
const form = document.getElementById("ask");
const note = document.getElementById("note");
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const fields = [...form.querySelectorAll("input, textarea")];
  const empty = fields.filter((f) => !f.value.trim());
  fields.forEach((f) => f.setAttribute("aria-invalid", String(empty.includes(f))));
  if (empty.length) {
    note.textContent = "اكتب الاسم والجهة وما تريدون أن يقرأه، ثم اطلب العرض.";
    note.classList.add("bad");
    empty[0].focus();
    return;
  }
  const v = Object.fromEntries(new FormData(form));
  const body = `الاسم: ${v.name}\nالجهة: ${v.entity}\n\n${v.message}`;
  location.href = `mailto:info@tanfeeth.io?subject=${encodeURIComponent("طلب عرض: تنفيذ AI")}&body=${encodeURIComponent(body)}`;
  note.classList.remove("bad");
  note.textContent = "فتحنا الرسالة في تطبيق البريد. أرسلها من هناك.";
});
