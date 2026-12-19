import {
  db, collection, doc, addDoc, setDoc, deleteDoc, getDocs
} from "./firebase.js";
import { loadApps, getApp, clearCache } from "./store.js";
import { pushReady, pushTo } from "./push.js";
import { renderAnnounceEditor } from "./announce.js";
import { openReportsCount } from "./reports.js";
import { openQuestionsCount } from "./questions.js";
import {
  getShots, saveShots, fileToShot, totalSize,
  MAX_SHOTS, MAX_ALL
} from "./shots.js";
import {
  $, esc, safeUrl, imgUrl, iconSrc, setTop, today, toast
} from "./util.js";

/* ---------- Admin home: list of all apps ---------- */
export async function showAdmin() {
  setTop("Admin", "#/");
  const v = $("view");
  v.innerHTML = '<p class="mut">Loading...</p>';
  let list;
  try {
    list = await loadApps();
  } catch (e) {
    v.innerHTML = '<p class="err">Could not load: ' +
      esc(e.code || e.message) + "</p>";
    return;
  }
  const mk = (a) => `
    <div class="row">
      <img class="ico" alt="" loading="lazy"
       src="${esc(iconSrc(a))}">
      <div class="info">
        <b>${esc(a.name)}</b>
        <span class="mut">v${esc(a.version || "-")}</span>
        ${a.published === false
          ? '<span class="tag warn">Hidden</span>'
          : '<span class="tag">Live</span>'}
      </div>
      <button class="btn ghost" data-edit="${esc(a.id)}">
        Edit
      </button>
    </div>`;
  const live = list.filter((a) => a.published !== false);
  const hid = list.filter((a) => a.published === false);
  const rows = (live.length ? live.map(mk).join("")
    : '<p class="mut">No apps yet.</p>') +
    '<h3 style="margin:18px 0 8px">Hidden apps (' + hid.length +
    ")</h3>" + (hid.length ? hid.map(mk).join("")
    : '<p class="mut">No hidden apps.</p>');
  v.innerHTML = `
    <button id="btnNew" class="btn block"
     style="margin-bottom:14px">+ Add new app</button>
    <button id="btnDash" class="btn ghost block"
     style="margin-bottom:14px">Dashboard</button>
    <button id="btnReports" class="btn ghost block"
     style="margin-bottom:14px">Reports</button>
    <button id="btnQuestions" class="btn ghost block"
     style="margin-bottom:14px">Questions</button>
    <button id="btnVault" class="btn ghost block"
     style="margin-bottom:14px">Private vault</button>
    ${pushReady() ? `
    <button id="btnPush" class="btn ghost block"
     style="margin-bottom:14px">Send notification</button>`
      : ""}
    <button id="btnUsers" class="btn ghost block"
     style="margin-bottom:14px">Users and logins</button>
    <button id="btnBackup" class="btn ghost block"
     style="margin-bottom:14px">Download backup</button>
    <button id="btnRestore" class="btn ghost block"
     style="margin-bottom:14px">Restore from backup</button>
    ${rows || '<p class="mut">No apps yet.</p>'}
    <div id="annBox"></div>`;
  renderAnnounceEditor($("annBox"));
  $("btnNew").onclick = () => {
    location.hash = "#/admin/new";
  };
  $("btnVault").onclick = () => {
    location.hash = "#/vault";
  };
  $("btnDash").onclick = () => {
    location.hash = "#/dashboard";
  };
  $("btnReports").onclick = () => {
    location.hash = "#/reports";
  };
  $("btnQuestions").onclick = () => {
    location.hash = "#/questions";
  };
  openQuestionsCount().then((n) => {
    const b = $("btnQuestions");
    if (b && n) b.textContent = "Questions (" + n + " open)";
  }).catch(() => {});
  openReportsCount().then((n) => {
    const b = $("btnReports");
    if (b && n) b.textContent = "Reports (" + n + " open)";
  }).catch(() => {});
  if ($("btnPush")) {
    $("btnPush").onclick = () => {
      location.hash = "#/push";
    };
  }
  $("btnUsers").onclick = () => {
    location.hash = "#/users";
  };
  $("btnBackup").onclick = backup;
  $("btnRestore").onclick = () => {
    location.hash = "#/restore";
  };
  v.onclick = (e) => {
    const b = e.target.closest("[data-edit]");
    if (b) location.hash = "#/admin/edit/" + b.dataset.edit;
  };
}

/* ---------- Add / Edit form ---------- */
function field(label, id, val, hint) {
  return `
    <label class="lbl" for="${id}">${label}</label>
    <input id="${id}" class="inp"
     value="${esc(val)}">
    ${hint ? `<p class="mut hint">${hint}</p>` : ""}`;
}

export async function showForm(id) {
  setTop(id ? "Edit app" : "Add app", "#/admin");
  const v = $("view");
  let a = {
    published: true, screenshots: []
  };
  if (id) {
    v.innerHTML = '<p class="mut">Loading...</p>';
    try { a = await getApp(id); } catch (e) { a = null; }
    if (!a) {
      v.innerHTML = '<p class="err">App not found.</p>';
      return;
    }
  }
  iconData = a.iconData || "";
  orig = { history: a.history || [] };
  shotData = id ? await getShots(id) : [];
  v.innerHTML = `
    ${field("Name *", "f_name", a.name)}
    ${field("Short line", "f_tagline", a.tagline)}
    <label class="lbl" for="f_type">App type</label>
    <select id="f_type" class="inp">
      <option value="web"
       ${a.appType !== "apk" ? "selected" : ""}>
        Web app (opens in browser)</option>
      <option value="apk"
       ${a.appType === "apk" ? "selected" : ""}>
        Android APK (download file)</option>
    </select>
    <label class="lbl" for="f_pt">Price</label>
    <select id="f_pt" class="inp">
      <option value="free"
       ${a.priceType !== "paid" ? "selected" : ""}>Free</option>
      <option value="paid"
       ${a.priceType === "paid" ? "selected" : ""}>Paid</option>
    </select>
    ${field("Price text (Paid apps, e.g. 100 BDT)", "f_price", a.price)}
    ${field("Category", "f_category", a.category)}
    ${field("Version", "f_version", a.version)}
    ${field("Size (e.g. 12 MB)", "f_size", a.size)}
    <label class="lbl">Logo</label>
    <div class="top">
      <img id="f_prev" class="ico big" alt="">
      <div>
        <button id="f_pick" type="button"
         class="btn ghost small">Choose from phone</button>
        <button id="f_clear" type="button"
         class="btn ghost small"
         style="margin-left:8px">Remove</button>
      </div>
    </div>
    <input id="f_file" type="file" accept="image/*"
     class="hide">
    ${field("Or logo image link", "f_icon", a.iconUrl,
      "Direct image link. GitHub or Google Drive " +
      "(shared with anyone) links also work.")}
    ${field("App link", "f_dl", a.downloadUrl,
      "Web app: its https address. APK: GitHub " +
      "Releases link or shared Google Drive link.")}
    <label class="lbl" for="f_shots">
      Screenshot links (one per line)</label>
    <textarea id="f_shots" class="inp" rows="4">${
      esc((a.screenshots || []).join("\n"))}</textarea>
    <label class="lbl">Screenshots from phone</label>
    <div id="f_shotprev"></div>
    <button id="f_shotpick" type="button"
     class="btn ghost small">Add from phone</button>
    <input id="f_shotfile" type="file" accept="image/*"
     multiple class="hide">
    <p class="mut hint">
      Up to 6 pictures. They are made smaller on your phone.</p>
    <label class="lbl" for="f_vids">
      Tutorial video links (one per line)</label>
    <textarea id="f_vids" class="inp" rows="3">${
      esc((a.videos || []).join("\n"))}</textarea>
    <p class="mut hint">
      YouTube, Vimeo or direct video links. Users can watch
      them inside the app.</p>
    <label class="lbl" for="f_desc">Full description</label>
    <textarea id="f_desc" class="inp" rows="8">${
      esc(a.description)}</textarea>
    <label class="lbl" for="f_whats">
      What's new in this version</label>
    <textarea id="f_whats" class="inp" rows="4">${
      esc(a.whatsNew)}</textarea>
    <p class="mut hint">
      Change "Version" when you release an update.
      Users then see an update notice.</p>
    <label class="chk">
      <input type="checkbox" id="f_feat"
       ${a.featured ? "checked" : ""}>
      Featured on home (slider)
    </label>
    <label class="chk">
      <input type="checkbox" id="f_pub"
       ${a.published !== false ? "checked" : ""}>
      Visible to users
    </label>
    ${pushReady() ? `
    <label class="chk">
      <input type="checkbox" id="f_notify">
      Notify users when I save
    </label>` : ""}
    <p id="f_err" class="err"></p>
    <button id="f_save" class="btn block">Save</button>
    ${id ? `<button id="f_del" class="btn block danger"
      style="margin-top:12px">Delete app</button>` : ""}`;

  const prev = () => {
    const src = iconData || imgUrl($("f_icon").value);
    if (src) $("f_prev").setAttribute("src", src);
    else $("f_prev").removeAttribute("src");
  };
  prev();
  $("f_icon").oninput = prev;
  $("f_pick").onclick = () => $("f_file").click();
  $("f_clear").onclick = () => {
    iconData = "";
    $("f_icon").value = "";
    prev();
  };
  $("f_file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const d = await toIcon(file);
      if (d.length > 150000) {
        throw new Error("Image is too big");
      }
      iconData = d;
      prev();
    } catch (err) {
      $("f_err").textContent =
        "Could not use this image: " + err.message;
    }
  };
  const paintShots = () => {
    $("f_shotprev").innerHTML = shotData.map((d, i) => `
      <div class="thumb">
        <img src="${d}" alt="">
        <button type="button" class="x"
         data-rm="${i}">&times;</button>
      </div>`).join("");
  };
  paintShots();
  $("f_shotprev").onclick = (e) => {
    const b = e.target.closest("[data-rm]");
    if (!b) return;
    shotData.splice(Number(b.dataset.rm), 1);
    paintShots();
  };
  $("f_shotpick").onclick = () => $("f_shotfile").click();
  $("f_shotfile").onchange = async (e) => {
    const files = Array.from(e.target.files);
    e.target.value = "";
    for (const file of files) {
      try {
        if (shotData.length >= MAX_SHOTS) {
          throw new Error("only " + MAX_SHOTS + " pictures");
        }
        const d = await fileToShot(file);
        if (totalSize(shotData) + d.length > MAX_ALL) {
          throw new Error("too many big pictures");
        }
        shotData.push(d);
      } catch (err) {
        $("f_err").textContent =
          "Could not add picture: " + err.message;
        break;
      }
    }
    paintShots();
  };
  $("f_save").onclick = () => save(id);
  if (id) $("f_del").onclick = () => remove(id);
}

function val(id) { return $(id).value.trim(); }

/* Picked logo, shrunk to a small square picture. */
let iconData = "";

/* Gallery screenshots of the app being edited. */
let shotData = [];

/* Old values of the app being edited (for version history). */
let orig = { history: [] };

/* Adds this version to the app's history list. */
function nextHistory(prev, data) {
  const h = (prev || []).slice();
  const v = data.version;
  if (!v) return h;
  if (h.length && h[0].version === v) {
    h[0] = {
      version: v, whatsNew: data.whatsNew, date: h[0].date
    };
  } else {
    h.unshift({
      version: v, whatsNew: data.whatsNew, date: today()
    });
  }
  return h.slice(0, 20);
}

async function toIcon(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => no(new Error("not an image"));
      i.src = url;
    });
    const S = 256;
    const c = document.createElement("canvas");
    c.width = S;
    c.height = S;
    const k = S / Math.max(img.width, img.height);
    const w = img.width * k;
    const h = img.height * k;
    c.getContext("2d")
      .drawImage(img, (S - w) / 2, (S - h) / 2, w, h);
    return c.toDataURL("image/webp", 0.9);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* Builds the message and sends it. Never blocks saving. */
async function notifyUsers(appId, d, before) {
  let title = "New app: " + d.name;
  let body = d.tagline || d.description || "Tap to see it.";
  if (before) {
    title = d.name + (d.version && d.version !== before.version
      ? " updated to v" + d.version : " updated");
    body = d.whatsNew || d.tagline || "Tap to see what changed.";
  }
  try {
    const r = await pushTo(title, body.slice(0, 120), appId);
    toast(r.phones
      ? "Notified " + r.sent + " of " + r.phones + " phones"
      : "Nobody has notifications on yet");
  } catch (e) {
    toast("Saved, but notification failed: " +
      (e.message || e.code));
  }
}

async function save(id) {
  const err = $("f_err");
  err.textContent = "";
  if (!val("f_name")) {
    err.textContent = "Name is required.";
    return;
  }
  const urls = [
    ["f_icon", "Icon link"], ["f_dl", "App link"]
  ];
  for (const [k, label] of urls) {
    if (val(k) && !safeUrl(val(k))) {
      err.textContent = label + " must start with https://";
      return;
    }
  }
  const shots = val("f_shots").split("\n")
    .map((s) => s.trim()).filter(Boolean);
  if (shots.some((s) => !safeUrl(s))) {
    err.textContent = "Every screenshot link must be https://";
    return;
  }
  const vids = val("f_vids").split("\n")
    .map((x) => x.trim()).filter(Boolean);
  if (vids.some((x) => !safeUrl(x))) {
    err.textContent = "Every video link must be https://";
    return;
  }
  const data = {
    priceType: $("f_pt").value,
    price: val("f_price"),
    videos: vids,
    name: val("f_name"),
    tagline: val("f_tagline"),
    category: val("f_category"),
    version: val("f_version"),
    size: val("f_size"),
    appType: $("f_type").value,
    iconUrl: val("f_icon"),
    iconData: iconData,
    downloadUrl: val("f_dl"),
    screenshots: shots,
    description: $("f_desc").value.trim(),
    whatsNew: $("f_whats").value.trim(),
    featured: $("f_feat").checked,
    published: $("f_pub").checked,
    updated: today()
  };
  data.history = nextHistory(orig.history, data);
  $("f_save").disabled = true;
  try {
    let appId = id;
    if (id) {
      await setDoc(doc(db, "apps", id), data, { merge: true });
    } else {
      data.createdAt = Date.now();
      const ref = await addDoc(collection(db, "apps"), data);
      appId = ref.id;
    }
    if (id || shotData.length) await saveShots(appId, shotData);
    clearCache();
    toast("Saved");
    const nb = $("f_notify");
    if (nb && nb.checked && data.published) {
      await notifyUsers(appId, data, id ? orig : null);
    }
    location.hash = "#/admin";
  } catch (e) {
    err.textContent = "Save failed: " + (e.code || e.message);
    $("f_save").disabled = false;
  }
}

async function remove(id) {
  if (!confirm("Delete this app for good?")) return;
  try {
    await deleteDoc(doc(db, "apps", id));
    clearCache();
    toast("Deleted");
    location.hash = "#/admin";
  } catch (e) {
    $("f_err").textContent =
      "Delete failed: " + (e.code || e.message);
  }
}

/* Saves apps, vault and users into one file. */
async function backup() {
  try {
    const grab = async (name) => {
      const s = await getDocs(collection(db, name));
      return s.docs.map((d) => ({ id: d.id, ...d.data() }));
    };
    const out = {
      date: today(),
      apps: await grab("apps"),
      private: await grab("private"),
      users: await grab("users"),
      shots: await grab("appshots")
    };
    const blob = new Blob(
      [JSON.stringify(out, null, 1)],
      { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "backup-" + today() + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    toast("Backup downloaded");
  } catch (e) {
    toast("Backup failed: " + (e.code || e.message));
  }
}
