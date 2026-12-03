import { useEffect, useRef } from 'react';
import suneditor from 'suneditor';
import plugins from 'suneditor/src/plugins';
import 'suneditor/dist/css/suneditor.min.css';
import NotebookVoiceNotes from './NotebookVoiceNotes.jsx';

const OPTIONS = {
  buttonList: [['undo', 'redo'], ['formatBlock'], ['bold', 'italic', 'underline', 'strike', 'subscript', 'superscript'], ['fontColor', 'hiliteColor'], ['list', 'align'], ['table', 'link'], ['removeFormat']],
  formats: ['p', 'h1', 'h2', 'h3', 'blockquote'],
  defaultStyle: 'font-family: inherit; font-size: 16px; line-height: 1.9;',
  minHeight: '480px', maxHeight: 'none', resizingBar: false, showPathLabel: false,
  charCounter: true, maxCharCount: 200000, charCounterType: 'byte-html',
  imageFileInput: false, imageUrlInput: false, videoFileInput: false, videoUrlInput: false,
  pasteTagsWhitelist: 'p|br|div|span|h1|h2|h3|h4|strong|b|em|i|u|s|sub|sup|ul|ol|li|blockquote|pre|code|table|thead|tbody|tr|th|td|a',
};

export default function NotebookNotes({ html, onChange, active, onVoicePendingChange, voiceDraftKey }) {
  const initial = useRef(html);
  const textarea = useRef(null);
  const instance = useRef(null);
  const callback = useRef(onChange); callback.current = onChange;
  useEffect(() => {
    let editor; let disposed = false;
    const element = textarea.current;
    // Defer initialization so React's development effect replay never creates
    // and destroys an editor in the same task.
    const timer = setTimeout(() => {
      if (disposed || !element?.isConnected) return;
      editor = suneditor.create(element, { ...OPTIONS, plugins, value: initial.current, placeholder: 'Start with a heading, a concept, or something you want to remember…' });
      instance.current = editor;
      const label = () => {
        if (disposed || !editor.getContext) return;
        const editable = editor.getContext().element.wysiwyg;
        editable.setAttribute('aria-label', 'Page notes'); editable.setAttribute('role', 'textbox'); editable.setAttribute('aria-multiline', 'true');
      };
      const report = () => { if (!disposed) callback.current({ html: editor.getContents(true) }); };
      label(); editor.onload = label; editor.onChange = value => callback.current({ html: value });
      // Input/blur capture text before an immediate Save or page switch; the
      // editor's normal onChange event waits for its undo-history debounce.
      editor.onInput = report; editor.onBlur = report;
    }, 0);
    return () => {
      disposed = true;
      instance.current = null;
      clearTimeout(timer);
      if (!editor) return;
      editor.onChange = null; editor.onInput = null; editor.onBlur = null; editor.onload = null;
      // SunEditor queues an untracked resource/size callback. Let it finish
      // before destroy removes the methods used by that callback.
      setTimeout(() => editor.destroy(), 0);
    };
  }, []);
  const insertVoiceNotes = content => {
    const editor = instance.current;
    if (!editor || !content) return false;
    if (new Blob([editor.getContents(true), content]).size > OPTIONS.maxCharCount) throw new Error('This page is full. Download your voice notes and add them to a new page.');
    editor.appendContents(content);
    callback.current({ html: editor.getContents(true) });
    return true;
  };
  return <div className="nb-rich-editor"><NotebookVoiceNotes onInsert={insertVoiceNotes} active={active} onPendingChange={onVoicePendingChange} draftKey={voiceDraftKey} /><textarea ref={textarea} hidden aria-hidden="true" /><p className="nb-hint">Use subscript and superscript for formulas such as H₂O and x². Ctrl / ⌘ + S saves your page.</p></div>;
}
