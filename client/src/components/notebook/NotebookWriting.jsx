import { useCallback, useEffect, useRef, useState } from 'react';
import { PenLine, Eraser, Undo2, Redo2, Trash2, Download, Hand } from 'lucide-react';
import toast from 'react-hot-toast';

const COLORS = ['#172554', '#2563eb', '#dc2626', '#16a34a', '#9333ea'];
const LABELS = ['Navy', 'Blue', 'Red', 'Green', 'Purple'];

function paintStroke(context, stroke) {
  context.globalCompositeOperation = stroke.tool === 'eraser' ? 'destination-out' : 'source-over';
  context.strokeStyle = stroke.color; context.fillStyle = stroke.color; context.lineWidth = stroke.width; context.lineCap = 'round'; context.lineJoin = 'round';
  const points = stroke.points;
  if (!points.length) return;
  if (points.length === 1) { context.beginPath(); context.arc(points[0][0], points[0][1], stroke.width / 2, 0, Math.PI * 2); context.fill(); return; }
  context.beginPath(); context.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) context.lineTo(...points[i]);
  context.stroke();
}

export default function NotebookWriting({ strokes, paper, onChange }) {
  const canvas = useRef(null); const container = useRef(null); const active = useRef(null); const values = useRef(strokes); values.current = strokes;
  const [tool, setTool] = useState('pen'); const [color, setColor] = useState(COLORS[0]); const [width, setWidth] = useState(3);
  const [redo, setRedo] = useState([]);

  const redraw = useCallback(() => {
    const element = canvas.current; if (!element) return;
    const context = element.getContext('2d'); if (!context) return;
    context.setTransform(1, 0, 0, 1, 0, 0); context.clearRect(0, 0, element.width, element.height);
    context.setTransform(element.width / 1000, 0, 0, element.height / 1400, 0, 0);
    for (const stroke of values.current) paintStroke(context, stroke);
    if (active.current) paintStroke(context, active.current.stroke);
  }, []);

  const finish = useCallback(() => {
    const drawing = active.current; if (!drawing) return;
    active.current = null;
    const next = [...values.current, drawing.stroke]; values.current = next; setRedo([]); onChange({ strokes: next }); redraw();
  }, [onChange, redraw]);

  useEffect(() => {
    const resize = () => {
      if (!canvas.current || !container.current) return;
      const pixels = Math.min(devicePixelRatio || 1, 2);
      const size = container.current.clientWidth;
      canvas.current.width = Math.round(size * pixels); canvas.current.height = Math.round(size * 1.4 * pixels); redraw();
    };
    const observer = new ResizeObserver(resize); observer.observe(container.current); resize();
    return () => observer.disconnect();
  }, [redraw]);
  useEffect(redraw, [strokes, redraw]);
  useEffect(() => { window.addEventListener('blur', finish); return () => { window.removeEventListener('blur', finish); finish(); }; }, [finish]);

  const point = event => {
    const bounds = canvas.current.getBoundingClientRect();
    return [Math.round(Math.max(0, Math.min(1000, (event.clientX - bounds.left) * 1000 / bounds.width)) * 100) / 100, Math.round(Math.max(0, Math.min(1400, (event.clientY - bounds.top) * 1400 / bounds.height)) * 100) / 100];
  };
  const start = event => {
    if (tool === 'pan' || active.current || (event.button !== 0 && event.pointerType === 'mouse')) return;
    const usedPoints = strokes.reduce((sum, stroke) => sum + stroke.points.length, 0);
    if (strokes.length >= 1500 || usedPoints >= 99000) return toast.error('This writing page is full. Add a new page.');
    event.preventDefault(); canvas.current.setPointerCapture(event.pointerId);
    active.current = { pointerId: event.pointerId, pointLimit: Math.min(8000, 100000 - usedPoints), stroke: { tool, color, width: tool === 'eraser' ? 28 : width, points: [point(event)] } }; redraw();
  };
  const move = event => {
    if (!active.current || active.current.pointerId !== event.pointerId) return;
    event.preventDefault();
    const stroke = active.current.stroke;
    for (const sample of event.nativeEvent.getCoalescedEvents?.() || [event]) {
      const next = point(sample); const previous = stroke.points[stroke.points.length - 1];
      if (Math.hypot(next[0] - previous[0], next[1] - previous[1]) >= 1 && stroke.points.length < active.current.pointLimit) stroke.points.push(next);
    }
    redraw();
  };
  const exportImage = () => {
    const output = document.createElement('canvas'); output.width = 1000; output.height = 1400;
    const context = output.getContext('2d'); context.fillStyle = '#ffffff'; context.fillRect(0, 0, 1000, 1400);
    if (paper !== 'plain') {
      context.strokeStyle = '#dbe4f0'; context.lineWidth = 1;
      for (let y = 32; y < 1400; y += 32) { context.beginPath(); context.moveTo(0, y); context.lineTo(1000, y); context.stroke(); }
      if (paper === 'grid') for (let x = 32; x < 1000; x += 32) { context.beginPath(); context.moveTo(x, 0); context.lineTo(x, 1400); context.stroke(); }
    }
    context.drawImage(canvas.current, 0, 0, 1000, 1400);
    const link = document.createElement('a'); link.download = 'notebook-writing.png'; link.href = output.toDataURL('image/png'); link.click();
  };

  return <div className="nb-writing">
    <div className="nb-writing-tools" role="toolbar" aria-label="Handwriting tools">
      <div className="nb-tool-group">{[[PenLine, 'pen', 'Pen'], [Eraser, 'eraser', 'Eraser'], [Hand, 'pan', 'Scroll']].map(([Icon, value, label]) => <button key={value} type="button" className={`nb-tool ${tool === value ? 'active' : ''}`} aria-label={label} aria-pressed={tool === value} onClick={() => setTool(value)} title={label}><Icon size={17} /><span>{label}</span></button>)}</div>
      <div className="nb-tool-group">{COLORS.map((value, index) => <button key={value} type="button" className={`nb-ink ${color === value ? 'selected' : ''}`} style={{ '--ink': value }} aria-label={`${LABELS[index]} ink`} aria-pressed={color === value} onClick={() => { setColor(value); setTool('pen'); }} />)}<label className="nb-width">Size <select aria-label="Pen thickness" value={width} onChange={event => setWidth(Number(event.target.value))}><option value={2}>Fine</option><option value={3}>Medium</option><option value={6}>Thick</option></select></label></div>
      <div className="nb-tool-group"><button type="button" className="nb-icon" aria-label="Undo stroke" disabled={!strokes.length} onClick={() => { setRedo([...redo, strokes[strokes.length - 1]]); onChange({ strokes: strokes.slice(0, -1) }); }}><Undo2 size={18} /></button><button type="button" className="nb-icon" aria-label="Redo stroke" disabled={!redo.length} onClick={() => { onChange({ strokes: [...strokes, redo[redo.length - 1]] }); setRedo(redo.slice(0, -1)); }}><Redo2 size={18} /></button><button type="button" className="nb-icon" aria-label="Clear handwriting" disabled={!strokes.length} onClick={() => { if (window.confirm('Clear all handwriting on this page? Typed notes and questions will stay.')) { onChange({ strokes: [] }); setRedo([]); } }}><Trash2 size={17} /></button><button type="button" className="nb-icon" aria-label="Download handwriting image" onClick={exportImage}><Download size={17} /></button></div>
    </div>
    <p className="nb-hint">Write with your pen, finger or mouse. Choose Scroll to move the page on a touch screen.</p>
    <div ref={container} className={`nb-paper nb-paper-${paper}`}><canvas ref={canvas} aria-label="Handwriting canvas" role="img" style={{ touchAction: tool === 'pan' ? 'pan-y' : 'none', cursor: tool === 'pan' ? 'grab' : 'crosshair' }} onPointerDown={start} onPointerMove={move} onPointerUp={event => { if (active.current?.pointerId === event.pointerId) finish(); }} onPointerCancel={event => { if (active.current?.pointerId === event.pointerId) finish(); }} onLostPointerCapture={finish} /><span className="nb-paper-label" aria-hidden="true">ACE2EXAMZ · MY NOTEBOOK</span></div>
  </div>;
}
