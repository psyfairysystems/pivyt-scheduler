// ─── SETUP INSTRUCTIONS FOR STACKBLITZ ───────────────────────────────────────
// 1. Paste this entire file into src/App.tsx (replacing everything)
// 2. Click Run — done! Tailwind loads automatically.
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect } from "react";

const ALL_DAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const WEEKDAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday"];

const PLATFORM_META = {
  LinkedIn:        { color:"bg-blue-950 text-blue-300 border-blue-800",         dot:"bg-blue-400"    },
  TikTok:          { color:"bg-zinc-100 text-zinc-900 border-zinc-300",          dot:"bg-zinc-900"    },
  "YouTube Shorts":{ color:"bg-red-950 text-red-300 border-red-800",            dot:"bg-red-400"     },
  Instagram:       { color:"bg-fuchsia-950 text-fuchsia-300 border-fuchsia-800",dot:"bg-fuchsia-400" },
  Facebook:        { color:"bg-indigo-950 text-indigo-300 border-indigo-800",   dot:"bg-indigo-400"  },
};

const STATUS_OPTIONS = ["Pending Approval","Approved","Scheduled","Posted"];
const STATUS_META = {
  "Pending Approval":{ color:"bg-amber-950 text-amber-300 border-amber-800"    },
  Approved:          { color:"bg-blue-950 text-blue-300 border-blue-800"       },
  Scheduled:         { color:"bg-violet-950 text-violet-300 border-violet-800" },
  Posted:            { color:"bg-emerald-950 text-emerald-300 border-emerald-800" },
};

const CONTENT_TYPES = ["Short Video","Carousel","Story","Static Post"];

const PROFILES = {
  "Joshua Brown": { active:"bg-blue-600 text-white", inactive:"bg-zinc-800 text-zinc-400" },
  "Pivyt.io":     { active:"bg-violet-600 text-white", inactive:"bg-zinc-800 text-zinc-400" },
};

const DEFAULT_PERMANENT_TAGS = {
  "Joshua Brown": ["#JoshuaBorhn"],
  "Pivyt.io":     ["#Pivyt","#DigitalMarketing"],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getMondayOfWeek(dateStr) {
  const d = new Date(dateStr);
  const mon = new Date(d);
  mon.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return mon.toISOString().split("T")[0];
}
function dateForDay(mondayStr, dayName) {
  const idx = ALL_DAYS.indexOf(dayName);
  if (idx < 0) return mondayStr;
  const d = new Date(mondayStr);
  d.setDate(d.getDate() + idx);
  return d.toISOString().split("T")[0];
}
function fmt(dateStr) {
  return new Date(dateStr).toLocaleDateString("en-US",{month:"short",day:"numeric"});
}

function assignSlots(titles, mondayStr, rules, contentType) {
  const activeRules = rules.filter(r => r.active && r.contentTypes.includes(contentType));
  if (!activeRules.length || !titles.length) return [];

  const staggeredRules = activeRules.filter(r => r.stagger);
  const soloRules      = activeRules.filter(r => !r.stagger);
  const slots = [];

  if (staggeredRules.length) {
    const staggerPlatforms = [...new Set(staggeredRules.flatMap(r => r.platforms))];
    const staggerDays = [...new Set(staggeredRules.flatMap(r => r.days))]
      .sort((a,b) => ALL_DAYS.indexOf(a) - ALL_DAYS.indexOf(b));
    titles.forEach((title, tIdx) => {
      staggerPlatforms.forEach((platform, pIdx) => {
        const dayIdx = (pIdx + tIdx * staggerPlatforms.length) % staggerDays.length;
        const day = staggerDays[dayIdx];
        slots.push({ platform, day, title, date: dateForDay(mondayStr, day) });
      });
    });
  }

  soloRules.forEach(rule => {
    rule.platforms.forEach(platform => {
      rule.days.forEach((day, idx) => {
        const title = titles[idx % titles.length];
        if (title) slots.push({ platform, day, title, date: dateForDay(mondayStr, day) });
      });
    });
  });

  return slots;
}

function exportToCSV(posts) {
  const headers = ["Title","Platform","Profile","Content Type","Day","Date","Status","Caption","Tags","Drive Link"];
  const rows = posts.map(p => [
    `"${(p.title||"").replace(/"/g,'""')}"`,
    `"${p.platform||""}"`,
    `"${p.profile||"Joshua Brown"}"`,
    `"${p.contentType||""}"`,
    `"${p.day||""}"`,
    `"${p.date||""}"`,
    `"${p.status||""}"`,
    `"${(p.caption||"").replace(/"/g,'""').replace(/\n/g,' ')}"`,
    `"${(p.tags||[]).join(' ')}"`,
    `"${p.driveLink||""}"`,
  ]);
  const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  const blob = new Blob([csv], { type:"text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `pivyt-schedule-${new Date().toISOString().split("T")[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── App ──────────────────────────────────────────────────────────────────────
export default function PivytScheduler() {
  const [posts,    setPosts]    = useState([]);
  const [rules,    setRules]    = useState([]);
  const [permTags, setPermTags] = useState(DEFAULT_PERMANENT_TAGS);
  const [loading,  setLoading]  = useState(true);
  const [tab,      setTab]      = useState("calendar");
  const [expandedId, setExpandedId] = useState(null);
  const [editFields, setEditFields] = useState({});
  const [filterPlatform, setFilterPlatform] = useState("All");
  const [filterStatus,   setFilterStatus]   = useState("All");
  const [filterProfile,  setFilterProfile]  = useState("All");
  const [toast, setToast] = useState(null);

  // Add content state
  const [addProfile,   setAddProfile]   = useState("Joshua Brown");
  const [addTitle,     setAddTitle]     = useState("");
  const [addCaption,   setAddCaption]   = useState("");
  const [addTags,      setAddTags]      = useState("");
  const [addType,      setAddType]      = useState("Short Video");
  const [addWeek,      setAddWeek]      = useState(() => getMondayOfWeek(new Date().toISOString().split("T")[0]));
  const [addSlots,     setAddSlots]     = useState([]);
  const [addDriveLink, setAddDriveLink] = useState("");

  // Rules state
  const [newRule, setNewRule] = useState({ name:"", platforms:[], days:[], contentTypes:["Short Video"], stagger:true, active:true });

  // Permanent tag editor
  const [permTagInput, setPermTagInput] = useState({ "Joshua Brown":"", "Pivyt.io":"" });

  useEffect(() => {
    if (!document.querySelector('script[src*="tailwindcss"]')) {
      const s = document.createElement("script");
      s.src = "https://cdn.tailwindcss.com";
      document.head.appendChild(s);
    }
    try {
      const pr = localStorage.getItem("pivyt-v8");
      const rr = localStorage.getItem("pivyt-rules-v4");
      const pt = localStorage.getItem("pivyt-permtags-v1");
      if (pr) setPosts(JSON.parse(pr));
      if (rr) setRules(JSON.parse(rr));
      if (pt) setPermTags(JSON.parse(pt));
    } catch {}
    setLoading(false);
  }, []);

  function savePosts(u)    { setPosts(u);    try { localStorage.setItem("pivyt-v8",        JSON.stringify(u)); } catch {} }
  function saveRules(u)    { setRules(u);    try { localStorage.setItem("pivyt-rules-v4",  JSON.stringify(u)); } catch {} }
  function savePermTags(u) { setPermTags(u); try { localStorage.setItem("pivyt-permtags-v1", JSON.stringify(u)); } catch {} }

  function showToast(msg, type="success") {
    setToast({msg,type});
    setTimeout(()=>setToast(null), 3000);
  }

  // ── Add content ────────────────────────────────────────────────────────────
  function previewSlots() {
    if (!addTitle.trim()) { showToast("Enter a title first","error"); return; }
    const slots = assignSlots([addTitle.trim()], getMondayOfWeek(addWeek), rules, addType);
    if (!slots.length) { showToast("No active rules match — set up rules in ⚙ Rules first","error"); return; }
    setAddSlots(slots);
  }

  function confirmAdd() {
    if (!addSlots.length) return;
    const profileTags  = permTags[addProfile] || [];
    const extraTags    = addTags.trim().split(/\s+/).filter(t => t.startsWith("#"));
    const allTags      = [...new Set([...profileTags, ...extraTags])];

    const newPosts = addSlots.map((s,i) => ({
      id:          `p-${Date.now()}-${i}`,
      title:       s.title,
      platform:    s.platform,
      day:         s.day,
      date:        s.date,
      contentType: addType,
      profile:     addProfile,
      status:      "Pending Approval",
      caption:     addCaption,
      tags:        allTags,
      driveLink:   addDriveLink,
      addedAt:     new Date().toISOString(),
    }));

    const merged = [...posts];
    let added = 0;
    newPosts.forEach(np => {
      const dup = merged.find(p =>
        p.title.toLowerCase()===np.title.toLowerCase() &&
        p.platform===np.platform && p.date===np.date
      );
      if (!dup) { merged.push(np); added++; }
    });
    savePosts(merged);
    setAddTitle(""); setAddCaption(""); setAddTags(""); setAddSlots([]); setAddDriveLink("");
    showToast(`✅ ${added} slot${added!==1?"s":""} added`);
    setTab("calendar");
  }

  // ── Post editing ───────────────────────────────────────────────────────────
  function updateField(id,field,val) { setEditFields(p=>({...p,[`${id}-${field}`]:val})); }
  function saveField(id,field) {
    const val = editFields[`${id}-${field}`];
    if (val===undefined) return;
    savePosts(posts.map(p=>p.id===id?{...p,[field]:val}:p));
    setEditFields(p=>{const n={...p};delete n[`${id}-${field}`];return n;});
    showToast("Saved");
  }
  function updateStatus(id,status) { savePosts(posts.map(p=>p.id===id?{...p,status}:p)); }
  function deletePost(id) { savePosts(posts.filter(p=>p.id!==id)); setExpandedId(null); showToast("Removed","error"); }

  // ── Rules ──────────────────────────────────────────────────────────────────
  function toggleRule(id)        { saveRules(rules.map(r=>r.id===id?{...r,active:!r.active}:r)); }
  function toggleRuleDay(id,day) { saveRules(rules.map(r=>r.id!==id?r:{...r,days:r.days.includes(day)?r.days.filter(d=>d!==day):[...r.days,day]})); }
  function toggleRulePl(id,pl)   { saveRules(rules.map(r=>r.id!==id?r:{...r,platforms:r.platforms.includes(pl)?r.platforms.filter(p=>p!==pl):[...r.platforms,pl]})); }
  function deleteRule(id)        { saveRules(rules.filter(r=>r.id!==id)); showToast("Rule removed","error"); }
  function addRule() {
    if (!newRule.name||!newRule.platforms.length||!newRule.days.length) { showToast("Fill name, platforms, and days","error"); return; }
    saveRules([...rules,{...newRule,id:`r-${Date.now()}`}]);
    setNewRule({name:"",platforms:[],days:[],contentTypes:["Short Video"],stagger:true,active:true});
    showToast("Rule added ✅");
  }

  // ── Permanent tags ─────────────────────────────────────────────────────────
  function addPermTag(profile) {
    const raw = permTagInput[profile]?.trim();
    if (!raw) return;
    const tag = raw.startsWith("#") ? raw : `#${raw}`;
    savePermTags({...permTags,[profile]:[...new Set([...(permTags[profile]||[]),tag])]});
    setPermTagInput(p=>({...p,[profile]:""}));
  }
  function removePermTag(profile,tag) {
    savePermTags({...permTags,[profile]:(permTags[profile]||[]).filter(t=>t!==tag)});
  }

  // ── Filters & view data ────────────────────────────────────────────────────
  const filtered = posts.filter(p => {
    if (filterPlatform!=="All" && p.platform!==filterPlatform) return false;
    if (filterStatus!=="All"   && p.status!==filterStatus)     return false;
    if (filterProfile!=="All"  && (p.profile||"Joshua Brown")!==filterProfile) return false;
    return true;
  });

  function getWeeks() {
    const weeks = {};
    filtered.forEach(p => {
      const key = getMondayOfWeek(p.date);
      if (!weeks[key]) weeks[key] = {};
      if (!weeks[key][p.day]) weeks[key][p.day] = [];
      weeks[key][p.day].push(p);
    });
    return Object.entries(weeks).sort(([a],[b])=>a.localeCompare(b));
  }
  const weeks = getWeeks();
  const allPlatforms = ["All",...[...new Set(posts.map(p=>p.platform))]];
  const stats = {
    total:     posts.length,
    pending:   posts.filter(p=>p.status==="Pending Approval").length,
    approved:  posts.filter(p=>p.status==="Approved").length,
    scheduled: posts.filter(p=>p.status==="Scheduled").length,
    posted:    posts.filter(p=>p.status==="Posted").length,
  };

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-zinc-950">
      <p className="text-zinc-600 text-sm">Loading…</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100" style={{fontFamily:"'DM Sans',system-ui,sans-serif"}}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400&display=swap" rel="stylesheet"/>

      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-2.5 rounded-xl shadow-2xl text-sm font-medium ${toast.type==="error"?"bg-red-500":"bg-emerald-500"} text-white`}>
          {toast.msg}
        </div>
      )}

      {/* ── Nav ── */}
      <header className="sticky top-0 z-40 bg-zinc-950 border-b border-zinc-800">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center flex-shrink-0">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="5" height="5" rx="1" fill="white"/><rect x="9" y="2" width="5" height="5" rx="1" fill="white" opacity=".6"/><rect x="2" y="9" width="5" height="5" rx="1" fill="white" opacity=".6"/><rect x="9" y="9" width="5" height="5" rx="1" fill="white"/></svg>
            </div>
            <span className="text-sm font-semibold tracking-tight">Pivyt Scheduler</span>
          </div>
          <nav className="flex items-center gap-1">
            {[["calendar","Calendar"],["add","+ Add"],["rules","Rules"],["list","List"]].map(([v,label])=>(
              <button key={v} onClick={()=>setTab(v)}
                className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${tab===v?"bg-zinc-800 text-zinc-100":"text-zinc-500 hover:text-zinc-300"}`}>
                {label}
              </button>
            ))}
            <div className="w-px h-4 bg-zinc-800 mx-1"/>
            <button onClick={()=>exportToCSV(posts)}
              className="text-xs px-3 py-1.5 rounded-lg font-medium text-zinc-500 hover:text-zinc-300 border border-zinc-800 hover:border-zinc-600 transition-all flex items-center gap-1.5">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M6 1v7M3 5l3 3 3-3M1 9v1a1 1 0 001 1h8a1 1 0 001-1V9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
              Export CSV
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-7 space-y-6">

        {/* Stats row */}
        <div className="grid grid-cols-5 gap-3">
          {[
            {label:"Total",     val:stats.total,     hi:"text-zinc-100"  },
            {label:"Pending",   val:stats.pending,   hi:"text-amber-400" },
            {label:"Approved",  val:stats.approved,  hi:"text-blue-400"  },
            {label:"Scheduled", val:stats.scheduled, hi:"text-violet-400"},
            {label:"Posted",    val:stats.posted,    hi:"text-emerald-400"},
          ].map(s=>(
            <div key={s.label} className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 text-center">
              <p className={`text-3xl font-bold tabular-nums ${s.hi}`}>{s.val}</p>
              <p className="text-xs text-zinc-600 mt-1 font-medium uppercase tracking-wider">{s.label}</p>
            </div>
          ))}
        </div>

        {/* ══ ADD CONTENT ═════════════════════════════════════════════════════ */}
        {tab==="add" && (
          <div className="grid grid-cols-5 gap-5">
            {/* Left col — 3/5 */}
            <div className="col-span-3 space-y-4">
              <Section title="Content Details">
                {/* Profile picker */}
                <Field label="Posting As">
                  <div className="flex gap-2">
                    {Object.keys(PROFILES).map(p=>(
                      <button key={p} onClick={()=>setAddProfile(p)}
                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${addProfile===p?PROFILES[p].active:PROFILES[p].inactive}`}>
                        {p}
                      </button>
                    ))}
                  </div>
                </Field>

                <Field label="Title / Topic">
                  <Input placeholder='e.g. "How To Fix a Broken Meta Pixel"'
                    value={addTitle} onChange={e=>{setAddTitle(e.target.value);setAddSlots([]);}}/>
                </Field>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Content Type">
                    <Select value={addType} onChange={e=>{setAddType(e.target.value);setAddSlots([]);}}>
                      {CONTENT_TYPES.map(ct=><option key={ct}>{ct}</option>)}
                    </Select>
                  </Field>
                  <Field label="Week">
                    <input type="date" value={addWeek} onChange={e=>setAddWeek(getMondayOfWeek(e.target.value))}
                      className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-violet-500 transition-colors"/>
                  </Field>
                </div>

                <button onClick={previewSlots}
                  className="w-full bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white text-sm font-semibold py-2.5 rounded-lg transition-colors">
                  Preview Slots →
                </button>
              </Section>

              {/* Slot preview */}
              {addSlots.length>0 && (
                <Section title={`Slots · ${addSlots.length} total · Stagger verified ✓`}>
                  <div className="divide-y divide-zinc-800 -mx-1">
                    {addSlots.map((s,i)=>(
                      <div key={i} className="flex items-center gap-3 py-2.5 px-1">
                        <span className={`text-xs px-2 py-0.5 rounded-full border font-medium flex-shrink-0 ${PLATFORM_META[s.platform]?.color||""}`}>{s.platform}</span>
                        <span className="text-xs font-medium text-zinc-300 flex-1 truncate">{s.title}</span>
                        <span className="text-xs text-zinc-600 flex-shrink-0">{s.day} · {fmt(s.date)}</span>
                      </div>
                    ))}
                  </div>
                  <button onClick={confirmAdd}
                    className="mt-3 w-full bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold py-2.5 rounded-lg transition-colors">
                    ✅ Confirm & Add to Calendar
                  </button>
                </Section>
              )}
            </div>

            {/* Right col — 2/5 */}
            <div className="col-span-2 space-y-4">
              <Section title="Caption">
                <textarea rows={7}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-violet-500 transition-colors placeholder-zinc-600 resize-none leading-relaxed"
                  placeholder="Write your caption here…"
                  value={addCaption} onChange={e=>setAddCaption(e.target.value)}/>
              </Section>

              <Section title="Tags">
                <Field label="Extra hashtags">
                  <Input placeholder="#MarketingTips #LeadGen #Ads"
                    value={addTags} onChange={e=>setAddTags(e.target.value)}/>
                </Field>
                <div>
                  <p className="text-xs text-zinc-600 mb-2">Permanent tags auto-added for {addProfile}:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(permTags[addProfile]||[]).length
                      ? (permTags[addProfile]||[]).map(t=>(
                          <span key={t} className="text-xs bg-violet-950 text-violet-300 border border-violet-800 px-2 py-0.5 rounded-full font-medium">{t}</span>
                        ))
                      : <span className="text-xs text-zinc-600">None — add them in Rules</span>
                    }
                  </div>
                </div>
              </Section>

              <Section title="Drive Link">
                <Input placeholder="https://drive.google.com/…"
                  value={addDriveLink} onChange={e=>setAddDriveLink(e.target.value)}/>
              </Section>
            </div>
          </div>
        )}

        {/* ══ RULES ════════════════════════════════════════════════════════════ */}
        {tab==="rules" && (
          <div className="grid grid-cols-2 gap-5">
            {/* Left — rules list + add form */}
            <div className="space-y-4">
              <Section title="Posting Rules">
                {rules.length===0 && (
                  <p className="text-sm text-zinc-600 py-4 text-center">No rules yet. Add one below.</p>
                )}
                <div className="divide-y divide-zinc-800 -mx-1">
                  {rules.map(rule=>(
                    <div key={rule.id} className={`px-1 py-4 ${!rule.active?"opacity-40":""}`}>
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div>
                          <p className="text-sm font-semibold text-zinc-100">{rule.name}</p>
                          <div className="flex gap-1.5 mt-1 flex-wrap">
                            <span className="text-xs bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded-full">{rule.contentTypes[0]}</span>
                            {rule.stagger && <span className="text-xs bg-amber-950 text-amber-400 border border-amber-800 px-2 py-0.5 rounded-full">↔ Staggered</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <button onClick={()=>toggleRule(rule.id)}
                            className={`text-xs px-2.5 py-1 rounded-full border font-medium ${rule.active?"bg-emerald-950 text-emerald-400 border-emerald-800":"bg-zinc-800 text-zinc-500 border-zinc-700"}`}>
                            {rule.active?"Active":"Paused"}
                          </button>
                          <button onClick={()=>deleteRule(rule.id)} className="text-zinc-600 hover:text-red-400 transition-colors text-xs">✕</button>
                        </div>
                      </div>
                      <div className="flex gap-1 flex-wrap mb-2">
                        {Object.keys(PLATFORM_META).map(pl=>(
                          <button key={pl} onClick={()=>toggleRulePl(rule.id,pl)}
                            className={`text-xs px-2 py-0.5 rounded-full border font-medium transition-all ${rule.platforms.includes(pl)?PLATFORM_META[pl].color:"bg-zinc-800 text-zinc-600 border-zinc-700"}`}>
                            {pl}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-1 flex-wrap">
                        {ALL_DAYS.map(day=>(
                          <button key={day} onClick={()=>toggleRuleDay(rule.id,day)}
                            className={`text-xs px-2 py-0.5 rounded-full border font-medium transition-all ${rule.days.includes(day)?"bg-violet-600 text-white border-violet-600":"bg-zinc-800 text-zinc-600 border-zinc-700"}`}>
                            {day.slice(0,3)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </Section>

              <Section title="+ Add New Rule">
                <Input placeholder="Rule name e.g. Joshua Short Videos"
                  value={newRule.name} onChange={e=>setNewRule(p=>({...p,name:e.target.value}))}/>
                <div className="flex gap-3 items-center">
                  <Select value={newRule.contentTypes[0]} onChange={e=>setNewRule(p=>({...p,contentTypes:[e.target.value]}))}>
                    {CONTENT_TYPES.map(ct=><option key={ct}>{ct}</option>)}
                  </Select>
                  <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer whitespace-nowrap">
                    <input type="checkbox" checked={newRule.stagger} onChange={e=>setNewRule(p=>({...p,stagger:e.target.checked}))} className="accent-violet-600"/>
                    Stagger platforms
                  </label>
                </div>
                <div className="flex gap-1 flex-wrap">
                  {Object.keys(PLATFORM_META).map(pl=>(
                    <button key={pl} onClick={()=>setNewRule(p=>({...p,platforms:p.platforms.includes(pl)?p.platforms.filter(x=>x!==pl):[...p.platforms,pl]}))}
                      className={`text-xs px-2.5 py-1 rounded-full border font-medium transition-all ${newRule.platforms.includes(pl)?PLATFORM_META[pl].color:"bg-zinc-800 text-zinc-600 border-zinc-700"}`}>
                      {pl}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1 flex-wrap">
                  {ALL_DAYS.map(day=>(
                    <button key={day} onClick={()=>setNewRule(p=>({...p,days:p.days.includes(day)?p.days.filter(d=>d!==day):[...p.days,day]}))}
                      className={`text-xs px-2.5 py-1 rounded-full border font-medium transition-all ${newRule.days.includes(day)?"bg-violet-600 text-white border-violet-600":"bg-zinc-800 text-zinc-600 border-zinc-700"}`}>
                      {day.slice(0,3)}
                    </button>
                  ))}
                </div>
                <button onClick={addRule}
                  className="w-full bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold py-2.5 rounded-lg transition-colors">
                  Add Rule
                </button>
              </Section>
            </div>

            {/* Right — permanent tags + schedule preview */}
            <div className="space-y-4">
              <Section title="Permanent Tags">
                <p className="text-xs text-zinc-600 -mt-1">These attach to every post automatically for that profile.</p>
                {Object.keys(PROFILES).map(profile=>(
                  <div key={profile} className="pt-2">
                    <p className="text-xs font-semibold text-zinc-400 mb-2">{profile}</p>
                    <div className="flex flex-wrap gap-1.5 mb-3 min-h-6">
                      {(permTags[profile]||[]).map(tag=>(
                        <span key={tag} className="flex items-center gap-1 text-xs bg-violet-950 text-violet-300 border border-violet-800 px-2 py-0.5 rounded-full font-medium">
                          {tag}
                          <button onClick={()=>removePermTag(profile,tag)} className="text-violet-600 hover:text-red-400 transition-colors leading-none ml-0.5">×</button>
                        </span>
                      ))}
                      {!(permTags[profile]||[]).length && <span className="text-xs text-zinc-700">No tags yet</span>}
                    </div>
                    <div className="flex gap-2">
                      <Input placeholder="#YourTag"
                        value={permTagInput[profile]||""}
                        onChange={e=>setPermTagInput(p=>({...p,[profile]:e.target.value}))}
                        onKeyDown={e=>{ if(e.key==="Enter") addPermTag(profile); }}/>
                      <button onClick={()=>addPermTag(profile)}
                        className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-sm font-medium rounded-lg transition-colors flex-shrink-0">
                        Add
                      </button>
                    </div>
                  </div>
                ))}
              </Section>

              <Section title="Schedule Preview">
                {!rules.filter(r=>r.active).length
                  ? <p className="text-xs text-zinc-600">No active rules yet</p>
                  : WEEKDAYS.map(day=>{
                      const dr = rules.filter(r=>r.active&&r.days.includes(day));
                      if (!dr.length) return null;
                      return (
                        <div key={day} className="flex items-start gap-3 mb-3 last:mb-0">
                          <span className="text-xs font-semibold text-zinc-500 w-24 flex-shrink-0 pt-0.5">{day}</span>
                          <div className="flex flex-wrap gap-1">
                            {dr.flatMap(r=>r.platforms.map(pl=>(
                              <span key={`${r.id}-${pl}`} className={`text-xs px-2 py-0.5 rounded-full border font-medium ${PLATFORM_META[pl]?.color||""}`}>
                                {pl}{r.stagger?" ↔":""}
                              </span>
                            )))}
                          </div>
                        </div>
                      );
                    })
                }
              </Section>
            </div>
          </div>
        )}

        {/* ══ CALENDAR + LIST ══════════════════════════════════════════════════ */}
        {(tab==="calendar"||tab==="list") && (
          <>
            {/* Filter bar */}
            <div className="flex gap-1.5 flex-wrap items-center">
              {allPlatforms.map(p=>(
                <Pill key={p} active={filterPlatform===p} onClick={()=>setFilterPlatform(p)}>{p}</Pill>
              ))}
              <span className="text-zinc-800 mx-1">|</span>
              {["All",...STATUS_OPTIONS].map(s=>(
                <Pill key={s} active={filterStatus===s} onClick={()=>setFilterStatus(s)}>{s}</Pill>
              ))}
              <span className="text-zinc-800 mx-1">|</span>
              {["All","Joshua Brown","Pivyt.io"].map(p=>(
                <Pill key={p} active={filterProfile===p} onClick={()=>setFilterProfile(p)}>{p==="All"?"All Profiles":p}</Pill>
              ))}
            </div>

            {/* Calendar */}
            {tab==="calendar" && (
              <div className="space-y-8">
                {weeks.length===0 && (
                  <div className="flex flex-col items-center justify-center py-24 text-zinc-700">
                    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" className="mb-3 opacity-40"><rect x="5" y="8" width="30" height="27" rx="3" stroke="currentColor" strokeWidth="2"/><path d="M5 15h30M14 5v6M26 5v6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                    <p className="text-sm">No posts yet</p>
                    <button onClick={()=>setTab("add")} className="mt-3 text-xs text-violet-400 hover:text-violet-300 underline">Add your first piece of content →</button>
                  </div>
                )}
                {weeks.map(([mondayKey,days])=>{
                  const label = new Date(mondayKey).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"});
                  const sortedDays = Object.keys(days).sort((a,b)=>ALL_DAYS.indexOf(a)-ALL_DAYS.indexOf(b));
                  return (
                    <div key={mondayKey}>
                      <p className="text-xs font-semibold text-zinc-600 uppercase tracking-widest mb-3">Week of {label}</p>
                      <div className="grid gap-3" style={{gridTemplateColumns:`repeat(${Math.min(sortedDays.length,5)},minmax(0,1fr))`}}>
                        {sortedDays.map(dayName=>{
                          const dayPosts = days[dayName]||[];
                          const titles   = dayPosts.map(p=>p.title.toLowerCase());
                          const conflict = titles.length!==new Set(titles).size;
                          return (
                            <div key={dayName} className={`bg-zinc-900 rounded-xl border overflow-hidden ${conflict?"border-red-700":"border-zinc-800"}`}>
                              <div className="px-3 pt-3 pb-2 border-b border-zinc-800 flex items-center justify-between">
                                <div>
                                  <p className="text-xs font-bold text-zinc-300">{dayName}</p>
                                  <p className="text-xs text-zinc-700">{fmt(dateForDay(mondayKey,dayName))}</p>
                                </div>
                                {conflict && <span className="text-xs text-red-400 font-medium">⚠ conflict</span>}
                              </div>
                              <div className="p-2 space-y-1.5">
                                {dayPosts.sort((a,b)=>a.platform.localeCompare(b.platform)).map(post=>(
                                  <PostCard key={post.id} post={post}
                                    expanded={expandedId===post.id}
                                    onToggle={()=>setExpandedId(expandedId===post.id?null:post.id)}
                                    onStatusChange={updateStatus}
                                    onDelete={deletePost}
                                    editFields={editFields}
                                    onFieldChange={updateField}
                                    onFieldSave={saveField}
                                  />
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* List */}
            {tab==="list" && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
                {filtered.length===0
                  ? <p className="text-center py-12 text-zinc-600 text-sm">No posts match your filters.</p>
                  : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="border-b border-zinc-800">
                          <tr>
                            {["Title","Platform","Profile","Date","Day","Status","Tags",""].map(h=>(
                              <th key={h} className="text-left text-xs font-semibold text-zinc-600 px-4 py-3 uppercase tracking-wider">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-800">
                          {filtered.sort((a,b)=>a.date.localeCompare(b.date)).map(post=>(
                            <tr key={post.id} className="hover:bg-zinc-800 transition-colors">
                              <td className="px-4 py-3 font-medium text-zinc-200 max-w-xs"><p className="truncate">{post.title}</p></td>
                              <td className="px-4 py-3">
                                <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${PLATFORM_META[post.platform]?.color||""}`}>{post.platform}</span>
                              </td>
                              <td className="px-4 py-3">
                                <span className={`text-xs px-2 py-0.5 rounded-full font-semibold text-white ${(post.profile||"Joshua Brown")==="Pivyt.io"?"bg-violet-600":"bg-blue-600"}`}>
                                  {(post.profile||"Joshua Brown")==="Pivyt.io"?"Pivyt":"Joshua"}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-xs text-zinc-500 whitespace-nowrap">{post.date}</td>
                              <td className="px-4 py-3 text-xs text-zinc-500">{post.day}</td>
                              <td className="px-4 py-3">
                                <select value={post.status} onChange={e=>updateStatus(post.id,e.target.value)}
                                  className={`text-xs px-2 py-0.5 rounded-full font-medium cursor-pointer outline-none border ${STATUS_META[post.status]?.color||""}`}>
                                  {STATUS_OPTIONS.map(s=><option key={s}>{s}</option>)}
                                </select>
                              </td>
                              <td className="px-4 py-3 text-xs text-zinc-600 max-w-xs"><p className="truncate">{(post.tags||[]).join(" ")||"—"}</p></td>
                              <td className="px-4 py-3">
                                <button onClick={()=>deletePost(post.id)} className="text-xs text-zinc-600 hover:text-red-400 transition-colors">Remove</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                }
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

// ─── Post Card ────────────────────────────────────────────────────────────────
function PostCard({ post, expanded, onToggle, onStatusChange, onDelete, editFields, onFieldChange, onFieldSave }) {
  const ck = `${post.id}-caption`;
  const lk = `${post.id}-driveLink`;
  const tk = `${post.id}-tags`;
  const pmeta = PLATFORM_META[post.platform] || {};
  const smeta = STATUS_META[post.status]     || {};
  return (
    <div className="border border-zinc-800 rounded-lg overflow-hidden">
      <div className="p-2.5 cursor-pointer hover:bg-zinc-800 transition-colors select-none" onClick={onToggle}>
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-semibold text-zinc-200 leading-snug line-clamp-2 flex-1">{post.title}</p>
          <span className="text-zinc-700 text-xs flex-shrink-0 mt-0.5">{expanded?"▲":"▼"}</span>
        </div>
        <div className="flex gap-1 mt-2 flex-wrap">
          <span className={`text-xs px-1.5 py-0.5 rounded-full border font-medium ${pmeta.color||""}`}>{post.platform}</span>
          <span className={`text-xs px-1.5 py-0.5 rounded-full border font-medium ${smeta.color||""}`}>{post.status}</span>
          {post.profile && (
            <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold text-white ${post.profile==="Pivyt.io"?"bg-violet-600":"bg-blue-600"}`}>
              {post.profile==="Pivyt.io"?"Pivyt":"Joshua"}
            </span>
          )}
          {post.caption && <span className="text-xs px-1.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800">caption ✓</span>}
        </div>
      </div>

      {expanded && (
        <div className="border-t border-zinc-800 bg-zinc-950 p-3 space-y-3">
          {/* Status */}
          <div>
            <p className="text-xs font-semibold text-zinc-500 mb-1.5">Status</p>
            <select value={post.status} onChange={e=>onStatusChange(post.id,e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 outline-none">
              {STATUS_OPTIONS.map(s=><option key={s}>{s}</option>)}
            </select>
          </div>

          {/* Caption */}
          <div>
            <p className="text-xs font-semibold text-zinc-500 mb-1.5">Caption</p>
            <textarea rows={4}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 outline-none resize-none leading-relaxed placeholder-zinc-600"
              placeholder="Write caption…"
              value={editFields[ck]!==undefined ? editFields[ck] : post.caption}
              onChange={e=>onFieldChange(post.id,"caption",e.target.value)}/>
            <button onClick={()=>onFieldSave(post.id,"caption")} className="text-xs text-violet-400 hover:text-violet-300 font-medium mt-1">Save caption</button>
          </div>

          {/* Tags */}
          <div>
            <p className="text-xs font-semibold text-zinc-500 mb-1.5">Tags</p>
            <div className="flex flex-wrap gap-1 mb-2">
              {(post.tags||[]).map(t=>(
                <span key={t} className="text-xs bg-violet-950 text-violet-300 border border-violet-800 px-2 py-0.5 rounded-full">{t}</span>
              ))}
            </div>
            <input
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 outline-none placeholder-zinc-600"
              placeholder="#Tag1 #Tag2 (space separated)"
              value={editFields[tk]!==undefined ? editFields[tk] : (post.tags||[]).join(" ")}
              onChange={e=>onFieldChange(post.id,"tags",e.target.value)}/>
            <button onClick={()=>{
              const raw = editFields[tk];
              if (raw!==undefined) {
                const tags = raw.split(/\s+/).filter(t=>t.startsWith("#"));
                onFieldChange(post.id,"tags",tags);
                onFieldSave(post.id,"tags");
              }
            }} className="text-xs text-violet-400 hover:text-violet-300 font-medium mt-1">Save tags</button>
          </div>

          {/* Drive link */}
          <div>
            <p className="text-xs font-semibold text-zinc-500 mb-1.5">Drive Link</p>
            <input
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 outline-none placeholder-zinc-600"
              placeholder="https://drive.google.com/…"
              value={editFields[lk]!==undefined ? editFields[lk] : post.driveLink}
              onChange={e=>onFieldChange(post.id,"driveLink",e.target.value)}/>
            {post.driveLink && <a href={post.driveLink} target="_blank" rel="noreferrer" className="text-xs text-blue-400 hover:text-blue-300 mt-1 block">Open Drive ↗</a>}
            <button onClick={()=>onFieldSave(post.id,"driveLink")} className="text-xs text-violet-400 hover:text-violet-300 font-medium mt-1">Save link</button>
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-zinc-800">
            <p className="text-xs text-zinc-700">{post.date} · {post.day}</p>
            <button onClick={()=>onDelete(post.id)} className="text-xs text-zinc-600 hover:text-red-400 font-medium transition-colors">Remove</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Small UI helpers ─────────────────────────────────────────────────────────
function Section({ title, children }) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 space-y-3">
      <p className="text-xs font-semibold text-zinc-500 uppercase tracking-widest">{title}</p>
      {children}
    </div>
  );
}
function Field({ label, children }) {
  return (
    <div>
      <p className="text-xs text-zinc-500 font-medium mb-1.5">{label}</p>
      {children}
    </div>
  );
}
function Input({ placeholder, value, onChange, onKeyDown }) {
  return (
    <input
      className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-violet-500 transition-colors placeholder-zinc-600"
      placeholder={placeholder} value={value} onChange={onChange} onKeyDown={onKeyDown}/>
  );
}
function Select({ value, onChange, children }) {
  return (
    <select
      className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-violet-500 transition-colors"
      value={value} onChange={onChange}>
      {children}
    </select>
  );
}
function Pill({ active, onClick, children }) {
  return (
    <button onClick={onClick}
      className={`text-xs px-3 py-1 rounded-full border font-medium transition-all ${active?"bg-violet-600 text-white border-violet-600":"bg-zinc-900 text-zinc-500 border-zinc-800 hover:border-zinc-600 hover:text-zinc-300"}`}>
      {children}
    </button>
  );
}
