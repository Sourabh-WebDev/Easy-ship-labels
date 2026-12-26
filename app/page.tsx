"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight, Check, ChevronDown, CircleHelp, FileImage, Info, Mail, Maximize2,
  Minus, Plus, Printer, RotateCcw, ScanLine, Settings2, Sparkles, Upload, X,
} from "lucide-react";
import styles from "./page.module.css";

type Side = "from" | "to";
type PrintMode = "both" | Side;

const tourSteps = [
  { target: "import", title: "Start with your addresses", body: "Upload a clear address photo here for OCR, or continue below to type the details manually." },
  { target: "addresses", title: "Enter the addresses", body: "These From and To fields are the information that appears inside your printed labels." },
  { target: "preview", title: "Preview the label", body: "This canvas shows the exact label arrangement. Use the zoom controls to inspect the details." },
  { target: "controls", title: "Fine-tune the layout", body: "Adjust frame sizes, the gap between frames, and text size from this settings panel." },
  { target: "print", title: "Print your label", body: "Choose Print both, From only, or To only. Your label is formatted for A4 landscape printing." },
];

const initialValues = {
  from: "Alex Morgan\n17 Willow Street\nBristol BS1 4QA",
  to: "Jamie Chen\n42 Oak Avenue\nLondon SW1A 1AA",
};

function clamp(value: string, min: number, max: number, fallback: number) {
  const parsed = Number(value);
  return Math.min(max, Math.max(min, Number.isFinite(parsed) && parsed ? parsed : fallback));
}

function splitOcrText(text: string) {
  const out: Record<Side, string[]> = { from: [], to: [] };
  const loose: string[] = [];
  let side: Side | null = null;
  const headings: [Side, RegExp][] = [
    ["from", /^\W*(from|sender|प्रेषक)\s*[:\-.,]?\s*/i],
    ["to", /^\W*(ship to|deliver to|to|receiver|recipient|प्राप्तकर्ता)\s*[:\-.,]?\s*/i],
  ];
  text.split("\n").forEach((rawLine) => {
    let line = rawLine.trim();
    if (!line) return;
    for (const [name, regex] of headings) {
      if (regex.test(line)) { side = name; line = line.replace(regex, ""); break; }
    }
    if (line) (side ? out[side] : loose).push(line);
  });
  const found = Boolean(out.from.length || out.to.length);
  if (!found) out.to = loose;
  else if (!out.from.length) out.from = loose;
  return { from: out.from.join("\n"), to: out.to.join("\n"), found };
}

export default function Home() {
  const [values, setValues] = useState(initialValues);
  const [dimensions, setDimensions] = useState({ fw: 100, fh: 70, tw: 135, th: 90 });
  const [fontSize, setFontSize] = useState(13);
  const [boxGap, setBoxGap] = useState(0);
  const [language, setLanguage] = useState("eng");
  const [status, setStatus] = useState("Ready to create your label");
  const [isScanning, setIsScanning] = useState(false);
  const [printMode, setPrintMode] = useState<PrintMode>("both");
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [tourRect, setTourRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);

  const updateValue = (side: Side, value: string) => setValues((current) => ({ ...current, [side]: value }));
  const updateDimension = (key: keyof typeof dimensions, value: string) => {
    const limits: Record<string, [number, number]> = { fw: [60, 190], fh: [40, 180], tw: [60, 190], th: [40, 180] };
    const [min, max] = limits[key];
    setDimensions((current) => ({ ...current, [key]: clamp(value, min, max, current[key]) }));
  };

  useEffect(() => {
    const fit = () => {
      const preview = previewRef.current;
      const sheet = sheetRef.current;
      const sheetWidth = sheet?.offsetWidth || 0;
      if (!preview || !sheet || !preview.clientWidth || !sheetWidth) return;
      const nextZoom = Math.min(1, Math.max(.25, (preview.clientWidth - 30) / sheetWidth));
      setZoom((current) => Math.abs(current - nextZoom) > .01 ? nextZoom : current);
    };
    const frame = window.requestAnimationFrame(fit);
    const retry = window.setTimeout(fit, 250);
    const secondRetry = window.setTimeout(fit, 800);
    const observer = typeof ResizeObserver === "undefined" || !previewRef.current ? null : new ResizeObserver(fit);
    if (observer && previewRef.current) observer.observe(previewRef.current);
    window.addEventListener("resize", fit);
    return () => { window.cancelAnimationFrame(frame); window.clearTimeout(retry); window.clearTimeout(secondRetry); observer?.disconnect(); window.removeEventListener("resize", fit); };
  }, []);

  useEffect(() => {
    if (window.localStorage.getItem("labelroom-tour-seen") !== "true") setTourOpen(true);
  }, []);

  useEffect(() => {
    if (!tourOpen) return;
    const updateTourTarget = () => {
      const target = document.querySelector(`[data-tour="${tourSteps[tourStep].target}"]`);
      if (!target) return;
      const rect = target.getBoundingClientRect();
      setTourRect({ top: rect.top - 8, left: rect.left - 8, width: rect.width + 16, height: rect.height + 16 });
    };
    updateTourTarget();
    window.addEventListener("resize", updateTourTarget);
    window.addEventListener("scroll", updateTourTarget, true);
    return () => { window.removeEventListener("resize", updateTourTarget); window.removeEventListener("scroll", updateTourTarget, true); };
  }, [tourOpen, tourStep]);

  useEffect(() => {
    const hasChanges = values.from !== initialValues.from || values.to !== initialValues.to;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      if (!hasChanges) return;
      event.preventDefault();
      event.returnValue = "Your entered addresses will be cleared.";
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [values]);

  const closeTour = () => {
    window.localStorage.setItem("labelroom-tour-seen", "true");
    setTourOpen(false);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "p") {
        event.preventDefault();
        window.print();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const scanImage = async (file: File) => {
    setIsScanning(true); setStatus("Reading your image…");
    try {
      const Tesseract = await import("tesseract.js");
      const result = await Tesseract.recognize(file, language);
      if (!result.data.text.trim()) throw new Error("empty");
      const parsed = splitOcrText(result.data.text);
      setValues({ from: parsed.from, to: parsed.to });
      setStatus(parsed.found ? "Scan complete — review the details below" : "Text found — move sender details into From if needed");
    } catch { setStatus("Couldn’t read that image. Try a sharper photo or enter the details manually."); }
    finally { setIsScanning(false); if (fileInput.current) fileInput.current.value = ""; }
  };

  const print = (mode: PrintMode) => {
    setPrintMode(mode);
    requestAnimationFrame(() => window.print());
  };

  const postcode = (text: string) => (text.match(/\b[1-9]\d{2} ?\d{3}\b/g)?.pop() || "").replace(" ", "");
  const overlap = dimensions.fw + dimensions.tw > 271 && dimensions.fh + dimensions.th > 182;

  return (
    <main className={styles.appShell}>
      <header className={styles.topbar}>
        <div className={styles.brand}><div className={styles.brandMark}><ScanLine size={17} /></div><span>Easy ship labels</span></div>
        <div className={styles.topbarRight}><span className={styles.saved}><span className={styles.dot} />Autosaved</span><a className={styles.iconButton} href="mailto:vermaanurag222@gmail.com" aria-label="Email support" title="Email support"><Mail size={18} /></a><button className={styles.iconButton} onClick={() => { setTourStep(0); setTourOpen(true); }} aria-label="Start tool tour" title="Take a tour"><CircleHelp size={18} /></button></div>
      </header>

      <section className={styles.workspaceHeader}>
        <div><h1>Easy ship labels</h1><p>Create a clean, print-ready label in seconds.</p></div>
        <button className={styles.secondaryButton} onClick={() => { setValues(initialValues); setDimensions({ fw: 100, fh: 70, tw: 135, th: 90 }); setFontSize(13); setStatus("Ready to create your label"); }}><RotateCcw size={16} />Start over</button>
      </section>

      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <div className={styles.step}><div className={styles.stepNumber}>01</div><div><h2>Import addresses</h2><p>Scan a photo or add details manually.</p></div></div>
          <label className={styles.uploadCard} data-tour="import">
            <input ref={fileInput} type="file" accept="image/*" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) scanImage(file); }} />
            <div className={styles.uploadIcon}>{isScanning ? <ScanLine className={styles.spin} size={22} /> : <Upload size={22} />}</div><div><strong>{isScanning ? "Reading image…" : "Upload a photo"}</strong><span>{isScanning ? "OCR is working its magic" : "PNG, JPG up to 10MB"}</span></div><ChevronDown size={17} className={styles.uploadArrow} />
          </label>
          <div className={styles.or}><span>or</span></div>
          <div className={styles.fieldGroup} data-tour="addresses"><label htmlFor="from">From <span>Sender</span></label><textarea id="from" value={values.from} onChange={(e) => updateValue("from", e.target.value)} /><div className={styles.fieldFooter}><span>Sender address</span><span>{values.from.length}/120</span></div></div>
          <div className={styles.fieldGroup}><label htmlFor="to">To <span>Receiver</span></label><textarea id="to" value={values.to} onChange={(e) => updateValue("to", e.target.value)} /><div className={styles.fieldFooter}><span>Receiver address</span><span>{values.to.length}/120</span></div></div>
          <button className={styles.swapButton} onClick={() => setValues({ from: values.to, to: values.from })}><ArrowLeftRight size={16} />Swap addresses</button>
          <div className={styles.languageRow}><label htmlFor="language">Text language</label><select id="language" value={language} onChange={(e) => setLanguage(e.target.value)}><option value="eng">English</option><option value="eng+hin">English + Hindi</option></select></div>
          <div className={styles.tip}><Sparkles size={15} /><span><strong>Quick tip</strong> Use a well-lit, flat photo for the most accurate scan.</span></div>
        </aside>

        <section className={styles.previewArea}>
          <div className={styles.previewToolbar}><div><span className={styles.sectionLabel}>Preview</span><span className={styles.status}><Check size={13} />{status}</span></div><div className={styles.zoomControls}><button onClick={() => setZoom((current) => Math.max(.5, current - .1))} aria-label="Zoom out"><Minus size={15} /></button><span>{Math.round(zoom * 100)}%</span><button onClick={() => setZoom((current) => Math.min(1.2, current + .1))} aria-label="Zoom in"><Plus size={15} /></button><button aria-label="Fit to window" onClick={() => setZoom(1)}><Maximize2 size={15} /></button></div></div>
          <div className={styles.canvas} ref={previewRef} data-tour="preview"><div className={styles.paperWrap} style={{ zoom }}><div className={styles.sheet} ref={sheetRef} data-print-mode={printMode}>
            <LabelCard side="from" text={values.from} width={dimensions.fw} height={dimensions.fh} fontSize={fontSize} boxGap={boxGap} />
            <LabelCard side="to" text={values.to} width={dimensions.tw} height={dimensions.th} fontSize={fontSize} boxGap={boxGap} />
          </div></div><span className={styles.canvasHint}>A4 landscape · 297 × 210 mm</span></div>
          <div className={styles.warning}>{overlap ? <><Info size={15} />Frames overlap. Make one smaller for a cleaner print.</> : <><Check size={15} />Everything fits neatly on the page.</>}</div>

          <div className={styles.controlsCard} data-tour="controls"><div className={styles.controlsHeader}><div><h2>Fine-tune layout</h2><p>Adjust the frame sizes, spacing and type scale.</p></div><div className={styles.controlsTools}><button className={styles.resetButton} onClick={() => { setDimensions({ fw: 100, fh: 70, tw: 135, th: 90 }); setBoxGap(0); setFontSize(13); }} title="Reset layout settings" aria-label="Reset layout settings"><RotateCcw size={14} /><span>Reset</span></button><Settings2 size={18} /></div></div><div className={styles.sizeGrid}><SizeControl title="From frame" widthKey="fw" heightKey="fh" dimensions={dimensions} updateDimension={updateDimension} /><SizeControl title="To frame" widthKey="tw" heightKey="th" dimensions={dimensions} updateDimension={updateDimension} /><div className={styles.fontControl}><label htmlFor="box-gap">Box gap <span>mm</span></label><input id="box-gap" type="number" min="0" max="8" value={boxGap} onChange={(e) => setBoxGap(clamp(e.target.value, 0, 8, 0))} /></div><div className={styles.fontControl}><label htmlFor="font-size">Text size <span>pt</span></label><input id="font-size" type="number" min="7" max="28" value={fontSize} onChange={(e) => setFontSize(clamp(e.target.value, 7, 28, 13))} /></div></div></div>

          <div className={styles.printBar} data-tour="print"><div><span className={styles.printReady}><span className={styles.dot} />Ready to print</span><p>Check your details one last time before printing.</p></div><div className={styles.printActions}><button className={styles.secondaryButton} onClick={() => print("from")}><Printer size={16} />From only</button><button className={styles.secondaryButton} onClick={() => print("to")}><Printer size={16} />To only</button><button className={styles.primaryButton} onClick={() => print("both")}><Printer size={16} />Print both <kbd>⌘ P</kbd></button></div></div>
        </section>
      </div>
      <footer className={styles.footer}><a className={styles.creditLink} href="https://sourabh-webdev-portfolio.vercel.app/" target="_blank" rel="noreferrer" aria-label="Made By Sourabh, copyright 2027"><span className={styles.creditWord}>Made</span><span className={styles.creditWord}>By</span><span className={styles.creditWord}>Sourabh</span><span className={styles.creditHeart}>❤</span><span className={styles.creditWord}>©</span><span className={styles.creditWord}>2027</span></a></footer>
      {tourOpen && <div className={styles.tourOverlay} role="dialog" aria-modal="true" aria-label="Labelroom tour">{tourRect && <div className={styles.tourSpotlight} style={{ top: tourRect.top, left: tourRect.left, width: tourRect.width, height: tourRect.height }} />}<div className={styles.tourCard}><div className={styles.tourProgress}><span>Labelroom tour</span><span>{tourStep + 1} / {tourSteps.length}</span></div><div className={styles.tourIcon}><Sparkles size={19} /></div><h2>{tourSteps[tourStep].title}</h2><p>{tourSteps[tourStep].body}</p><div className={styles.tourDots}>{tourSteps.map((step, index) => <button key={step.title} className={index === tourStep ? styles.activeTourDot : ""} onClick={() => setTourStep(index)} aria-label={`Go to tour step ${index + 1}`} />)}</div><div className={styles.tourActions}><button className={styles.tourSkip} onClick={closeTour}>Skip tour</button>{tourStep < tourSteps.length - 1 ? <button className={styles.primaryButton} onClick={() => setTourStep((current) => current + 1)}>Next <ArrowLeftRight size={14} /></button> : <button className={styles.primaryButton} onClick={closeTour}>Get started <Check size={14} /></button>}</div></div></div>}
    </main>
  );
}

function SizeControl({ title, widthKey, heightKey, dimensions, updateDimension }: { title: string; widthKey: keyof typeof dimensions; heightKey: keyof typeof dimensions; dimensions: typeof initialDimensions; updateDimension: (key: keyof typeof initialDimensions, value: string) => void }) {
  return <div className={styles.sizeControl}><strong>{title}</strong>{([widthKey, heightKey] as const).map((key, index) => <div className={styles.rangeRow} key={key}><span>{index ? "Height" : "Width"}</span><input type="range" min={index ? 40 : 60} max={index ? 180 : 190} value={dimensions[key]} onChange={(e) => updateDimension(key, e.target.value)} /><div className={styles.mmInput}><input type="number" value={dimensions[key]} onChange={(e) => updateDimension(key, e.target.value)} /><span>mm</span></div></div>)}</div>;
}

const initialDimensions = { fw: 100, fh: 70, tw: 135, th: 90 };

function LabelCard({ side, text, width, height, fontSize, boxGap }: { side: Side; text: string; width: number; height: number; fontSize: number; boxGap: number }) {
  const inset = side === "to" ? Math.max(0, 4 - boxGap / 2) : 4;
  return <article className={`${styles.labelCard} ${styles[side]}`} style={{ width: `${width}mm`, height: `${height}mm`, fontSize: `${fontSize}pt`, ...(side === "to" ? { right: `${inset}mm`, bottom: `${inset}mm` } : {}) }}><div className={styles.labelTop}><span className={styles.labelTag}>{side === "from" ? "From" : "To"}</span></div><div className={styles.labelBody}>{text}</div></article>;
}
