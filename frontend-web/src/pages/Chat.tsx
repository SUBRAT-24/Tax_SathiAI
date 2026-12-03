import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import toast from 'react-hot-toast';
import {
  Send,
  MessageSquare,
  Plus,
  Bookmark,
  ThumbsUp,
  ThumbsDown,
  Copy,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  Trash2,
  Pencil,
  Search,
  ChevronDown,
  ChevronUp,
  Sparkles,
  ShieldCheck,
  Wrench,
  Paperclip,
  FileText,
  FileCheck2,
  X,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import axios from 'axios';
import api from '../utils/api';
import type { RootState, AppDispatch } from '../store/store';
import {
  sendQuery,
  addUserMessage,
  clearMessages,
  fetchSessions,
  fetchSessionMessages,
  renameSession,
  deleteSession,
  submitFeedback,
  toggleBookmark,
  fetchBookmarks,
  fetchSuggestions,
  type Source,
  type AttachedDocumentMeta,
} from '../store/chatSlice';
import { Button, Skeleton } from '../components/ui';
import { pageVariants } from '../animations/variants';
import styles from './Chat.module.css';

function CitationItem({ src }: { src: Source }) {
  const [expanded, setExpanded] = useState(false);
  const title = src.doc_name || src.section || `CBIC Document (Page ${src.page || 1})`;

  return (
    <button
      type="button"
      className={styles.citationChip}
      onClick={() => src.text_preview && setExpanded((prev) => !prev)}
    >
      <div className={styles.citationHeader}>
        <span>
          § {title}
          {src.page ? ` · p.${src.page}` : ''}
          {src.category ? ` · ${src.category}` : ''}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {typeof src.relevance_score === 'number' && (
            <span className={styles.citationScore}>
              {Math.round(src.relevance_score * 100)}% match
            </span>
          )}
          {src.text_preview && (expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />)}
        </span>
      </div>
      {expanded && src.text_preview && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.2 }}
          className={styles.citationPreview}
        >
          {src.text_preview}
        </motion.div>
      )}
    </button>
  );
}

interface AttachedDocState {
  localId: number;
  filename: string;
  fileSize: number;
  status: 'uploading' | 'ready' | 'error';
  docId?: number;
  chunksCount?: number;
  ocrUsed?: boolean;
  error?: string;
}

const formatFileSize = (bytes: number): string => {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

export default function Chat() {
  const [input, setInput] = useState('');
  const [historyOpen, setHistoryOpen] = useState(() => window.innerWidth > 900);
  const [historyTab, setHistoryTab] = useState<'sessions' | 'bookmarks'>('sessions');
  const [sessionSearch, setSessionSearch] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [attachedDoc, setAttachedDoc] = useState<AttachedDocState | null>(null);
  const [dragOverComposer, setDragOverComposer] = useState(false);
  const [awaitingAttachSend, setAwaitingAttachSend] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadSeqRef = useRef(0);
  const uploadPromiseRef = useRef<Promise<AttachedDocState | null> | null>(null);
  const dispatch = useDispatch<AppDispatch>();
  const {
    sessions,
    sessionsLoading,
    currentSessionId,
    messages,
    messagesLoading,
    bookmarks,
    suggestions,
    loading,
  } = useSelector((state: RootState) => state.chat);

  useEffect(() => {
    dispatch(fetchSessions());
    dispatch(fetchSuggestions());
    dispatch(fetchBookmarks());
  }, [dispatch]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
    }
  }, [input]);

  const uploadAndAttachFile = (file: File): Promise<AttachedDocState | null> => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      toast.error('Only PDF documents are supported for statutory indexing');
      return Promise.resolve(null);
    }
    if (file.size === 0) {
      toast.error('The selected PDF file is empty');
      return Promise.resolve(null);
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('PDF file size must be under 10 MB');
      return Promise.resolve(null);
    }

    const seq = ++uploadSeqRef.current;
    const pendingState: AttachedDocState = {
      localId: seq,
      filename: file.name,
      fileSize: file.size,
      status: 'uploading',
    };
    setAttachedDoc(pendingState);

    const formData = new FormData();
    formData.append('file', file);

    const task = (async (): Promise<AttachedDocState | null> => {
      try {
        const { data } = await api.post('/documents/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        if (uploadSeqRef.current !== seq) return null;

        const uploaded = data?.data as
          | {
              id?: number;
              filename?: string;
              status?: string;
              chunks_count?: number;
              ocr_used?: boolean;
            }
          | undefined;

        if (uploaded?.status === 'failed') {
          const failedState: AttachedDocState = {
            ...pendingState,
            status: 'error',
            error: 'No readable text extracted from this PDF',
          };
          setAttachedDoc(failedState);
          toast.error('Could not extract text from the uploaded PDF');
          return failedState;
        }

        const readyState: AttachedDocState = {
          localId: seq,
          filename: uploaded?.filename || file.name,
          fileSize: file.size,
          status: 'ready',
          docId: uploaded?.id,
          chunksCount: uploaded?.chunks_count,
          ocrUsed: uploaded?.ocr_used,
        };
        setAttachedDoc(readyState);
        toast.success(
          `"${readyState.filename}" indexed (${readyState.chunksCount ?? 0} chunks) — ready to answer`
        );
        textareaRef.current?.focus();
        return readyState;
      } catch (err: unknown) {
        if (uploadSeqRef.current !== seq) return null;
        let errorMsg = 'Document upload failed';
        if (axios.isAxiosError(err)) {
          const detail = (err.response?.data as { detail?: string; message?: string } | undefined)
            ?.detail;
          const msg = (err.response?.data as { detail?: string; message?: string } | undefined)
            ?.message;
          errorMsg = detail || msg || errorMsg;
        } else if (err instanceof Error && err.message) {
          errorMsg = err.message;
        }
        const errorState: AttachedDocState = {
          ...pendingState,
          status: 'error',
          error: errorMsg,
        };
        setAttachedDoc(errorState);
        toast.error(errorMsg);
        return errorState;
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    })();

    uploadPromiseRef.current = task;
    return task;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadAndAttachFile(file);
  };

  const handleRemoveAttachment = () => {
    uploadSeqRef.current += 1;
    uploadPromiseRef.current = null;
    setAttachedDoc(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const sendText = async (text: string) => {
    if (loading || awaitingAttachSend) return;

    const trimmedInput = text.trim();
    if (trimmedInput.length > 0 && trimmedInput.length < 3) {
      toast.error('Please enter at least 3 characters');
      return;
    }

    let activeDoc = attachedDoc;
    if (activeDoc?.status === 'uploading' && uploadPromiseRef.current) {
      setAwaitingAttachSend(true);
      activeDoc = await uploadPromiseRef.current;
      setAwaitingAttachSend(false);
    }

    if (activeDoc?.status === 'error') {
      toast.error('Please dismiss or replace the failed PDF before sending');
      return;
    }

    const readyDoc = activeDoc?.status === 'ready' ? activeDoc : null;
    const query =
      trimmedInput ||
      (readyDoc
        ? `Analyze the uploaded document "${readyDoc.filename}" and summarize key GST statutory provisions, amounts, compliance dates, and required actions.`
        : '');

    if (!query || query.length < 3) return;

    const attachmentMeta: AttachedDocumentMeta | undefined = readyDoc
      ? {
          id: readyDoc.docId,
          filename: readyDoc.filename,
          chunks_count: readyDoc.chunksCount,
          ocr_used: readyDoc.ocrUsed,
        }
      : undefined;

    setInput('');
    if (readyDoc) {
      uploadSeqRef.current += 1;
      uploadPromiseRef.current = null;
      setAttachedDoc(null);
    }

    dispatch(addUserMessage({ content: query, attachment: attachmentMeta }));
    const res = await dispatch(sendQuery({ query, sessionId: currentSessionId || undefined }));
    if (sendQuery.fulfilled.match(res)) {
      dispatch(fetchSessions());
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendText(input);
    }
  };

  const handleSelectSession = (sessionId: number) => {
    dispatch(fetchSessionMessages(sessionId));
    if (window.innerWidth <= 900) setHistoryOpen(false);
  };

  const handleRenameSubmit = async (sessionId: number) => {
    const trimmed = editTitle.trim();
    if (trimmed) {
      await dispatch(renameSession({ sessionId, title: trimmed }));
      toast.success('Conversation renamed');
    }
    setEditingId(null);
  };

  const handleDeleteSession = async (e: React.MouseEvent, sessionId: number) => {
    e.stopPropagation();
    await dispatch(deleteSession(sessionId));
    toast.success('Conversation deleted');
  };

  const handleCopy = async (id: number, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      toast.success('Copied to clipboard');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      toast.error('Unable to copy');
    }
  };

  const handleBookmark = async (messageId: number) => {
    await dispatch(toggleBookmark(messageId));
    dispatch(fetchBookmarks());
  };

  const filteredSessions = sessions.filter((s) =>
    (s.title || 'New Chat').toLowerCase().includes(sessionSearch.toLowerCase())
  );

  const activeSession = sessions.find((s) => s.id === currentSessionId);

  const fallbackExamples = [
    'What is Input Tax Credit and when is it blocked under Section 17(5)?',
    'What are the due dates for GSTR-1 and GSTR-3B filing?',
    'What is the GST rate and SAC code for IT & software services?',
    'How to calculate late fee and interest for delayed GSTR-3B?',
  ];
  const displaySuggestions = suggestions.length > 0 ? suggestions : fallbackExamples;

  return (
    <motion.div
      className={styles.chatShell}
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      {/* ─── Left History & Bookmarks Drawer ─────────────────────── */}
      {historyOpen && (
        <aside className={styles.historyPanel} aria-label="Conversation history">
          <div className={styles.historyTop}>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button
                variant="primary"
                size="sm"
                style={{ flex: 1 }}
                onClick={() => dispatch(clearMessages())}
              >
                <Plus size={15} /> New Chat
              </Button>
              <Button
                variant="secondary"
                size="sm"
                iconOnly
                onClick={() => setHistoryOpen(false)}
                aria-label="Hide history panel"
              >
                <PanelLeftClose size={15} />
              </Button>
            </div>

            <div className={styles.historyTabs}>
              <button
                type="button"
                className={`${styles.historyTab} ${historyTab === 'sessions' ? styles.historyTabActive : ''}`}
                onClick={() => setHistoryTab('sessions')}
              >
                <MessageSquare size={13} /> Sessions ({sessions.length})
              </button>
              <button
                type="button"
                className={`${styles.historyTab} ${historyTab === 'bookmarks' ? styles.historyTabActive : ''}`}
                onClick={() => {
                  setHistoryTab('bookmarks');
                  dispatch(fetchBookmarks());
                }}
              >
                <Bookmark size={13} /> Saved ({bookmarks.length})
              </button>
            </div>

            {historyTab === 'sessions' && (
              <div className={styles.historySearch}>
                <Search size={13} className={styles.historySearchIcon} />
                <input
                  type="text"
                  value={sessionSearch}
                  onChange={(e) => setSessionSearch(e.target.value)}
                  placeholder="Filter conversations..."
                  className={styles.historySearchInput}
                />
              </div>
            )}
          </div>

          <div className={styles.historyList}>
            {historyTab === 'sessions' ? (
              sessionsLoading ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 4 }}>
                  <Skeleton variant="button" />
                  <Skeleton variant="button" />
                  <Skeleton variant="button" />
                </div>
              ) : filteredSessions.length === 0 ? (
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--muted)', padding: 12, textAlign: 'center' }}>
                  {sessionSearch ? 'No matching conversations' : 'No saved conversations yet'}
                </p>
              ) : (
                filteredSessions.map((s) => (
                  <div
                    key={s.id}
                    onClick={() => editingId !== s.id && handleSelectSession(s.id)}
                    className={`${styles.sessionItem} ${currentSessionId === s.id ? styles.sessionItemActive : ''}`}
                  >
                    <div className={styles.sessionTitleWrap}>
                      {editingId === s.id ? (
                        <input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onBlur={() => handleRenameSubmit(s.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleRenameSubmit(s.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          autoFocus
                          className={styles.renameInput}
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        <>
                          <div className={styles.sessionTitle}>{s.title || 'New Consultation'}</div>
                          <div className={styles.sessionDate}>
                            {s.updated_at ? new Date(s.updated_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : 'Recent'}
                          </div>
                        </>
                      )}
                    </div>
                    {editingId !== s.id && (
                      <div className={styles.sessionActions}>
                        <button
                          type="button"
                          className={styles.miniIconBtn}
                          aria-label="Rename session"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingId(s.id);
                            setEditTitle(s.title);
                          }}
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          className={`${styles.miniIconBtn} ${styles.miniIconBtnDanger}`}
                          aria-label="Delete session"
                          onClick={(e) => handleDeleteSession(e, s.id)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )
            ) : bookmarks.length === 0 ? (
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--muted)', padding: 12, textAlign: 'center' }}>
                Bookmark any statutory answer to save it here for quick reference.
              </p>
            ) : (
              bookmarks.map((bm) => (
                <div key={bm.id} className={styles.bookmarkCard}>
                  <div className={styles.bookmarkExcerpt}>{bm.content}</div>
                  <div className={styles.bookmarkMeta}>
                    <span>
                      {bm.timestamp ? new Date(bm.timestamp).toLocaleDateString('en-IN') : ''}
                    </span>
                    <button
                      type="button"
                      className={styles.miniIconBtn}
                      onClick={() => handleCopy(bm.id, bm.content)}
                      title="Copy bookmarked answer"
                    >
                      {copiedId === bm.id ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      )}

      {/* ─── Main Conversation Canvas ─────────────────────────────── */}
      <div className={styles.chatMain}>
        <div className={styles.chatHeader}>
          <div className={styles.chatHeaderLeft}>
            {!historyOpen && (
              <Button
                variant="secondary"
                size="sm"
                iconOnly
                onClick={() => setHistoryOpen(true)}
                aria-label="Show history panel"
              >
                <PanelLeftOpen size={16} />
              </Button>
            )}
            <div style={{ minWidth: 0 }}>
              <div className={styles.chatHeaderTitle}>
                {activeSession?.title || 'New Statutory Consultation'}
              </div>
              <div className={styles.chatHeaderMeta}>
                <span>CBIC Acts &amp; Rules Grounded</span>
                <span>•</span>
                <span>Multi-turn Context Active</span>
              </div>
            </div>
          </div>

          <Link to="/tools">
            <Button variant="secondary" size="sm">
              <Wrench size={14} /> GST Calculators
            </Button>
          </Link>
        </div>

        <div className={styles.messages}>
          <div className={styles.messagesInner}>
            {messagesLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <Skeleton variant="card" />
                <Skeleton variant="card" />
              </div>
            ) : messages.length === 0 ? (
              <div className={styles.emptyWrap}>
                <div className={styles.emptyIcon}>
                  <Sparkles size={24} />
                </div>
                <h1 className={styles.emptyTitle}>Ask Any Indian GST Question</h1>
                <p className={styles.emptyDesc}>
                  Grounded in the CGST Act, IGST Act, Rules 2017, CBIC circulars, and your uploaded PDFs.
                </p>

                <div className={styles.examplesGrid}>
                  {displaySuggestions.slice(0, 6).map((q, i) => (
                    <button
                      type="button"
                      key={i}
                      onClick={() => sendText(q)}
                      className={styles.exampleChip}
                    >
                      <span>{q}</span>
                      <Send size={13} style={{ flexShrink: 0, opacity: 0.6 }} />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <AnimatePresence initial={false}>
                  {messages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 12, scale: 0.985 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className={`${styles.message} ${
                        msg.role === 'user' ? styles.messageUser : styles.messageAssistant
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <>
                          {msg.attachment && (
                            <div className={styles.messageAttachment}>
                              <FileText size={13} />
                              <span>{msg.attachment.filename}</span>
                              {typeof msg.attachment.chunks_count === 'number' && (
                                <span className={styles.messageAttachmentMeta}>
                                  · {msg.attachment.chunks_count} chunks
                                </span>
                              )}
                            </div>
                          )}
                          <p>{msg.content}</p>
                        </>
                      ) : (
                        <>
                        {(msg.confidence_score !== undefined || msg.intent_tag || msg.response_time_ms) && (
                          <div className={styles.assistantMeta}>
                            {typeof msg.confidence_score === 'number' && (
                              <span className={styles.metaPill}>
                                <ShieldCheck size={12} />
                                {Math.round(msg.confidence_score * 100)}% Grounded
                              </span>
                            )}
                            {msg.intent_tag && (
                              <span className={`${styles.metaPill} ${styles.metaPillMuted}`}>
                                {msg.intent_tag}
                              </span>
                            )}
                            {typeof msg.response_time_ms === 'number' && (
                              <span className={`${styles.metaPill} ${styles.metaPillMuted}`}>
                                {(msg.response_time_ms / 1000).toFixed(2)}s
                              </span>
                            )}
                          </div>
                        )}

                        <div className={styles.markdown}>
                          <ReactMarkdown>{msg.content}</ReactMarkdown>
                        </div>

                        {msg.sources && msg.sources.length > 0 && (
                          <div className={styles.citationsBox}>
                            <div className={styles.citationsLabel}>
                              Statutory Sources ({msg.sources.length}) — click to inspect excerpt
                            </div>
                            <div className={styles.citationsList}>
                              {msg.sources.map((src, idx) => (
                                <CitationItem key={idx} src={src} />
                              ))}
                            </div>
                          </div>
                        )}

                        <div className={styles.msgActions}>
                          <div className={styles.msgActionGroup}>
                            <button
                              type="button"
                              className={styles.actionBtn}
                              onClick={() => handleCopy(msg.id, msg.content)}
                            >
                              {copiedId === msg.id ? <Check size={13} /> : <Copy size={13} />}
                              {copiedId === msg.id ? 'Copied' : 'Copy'}
                            </button>
                            <button
                              type="button"
                              className={`${styles.actionBtn} ${msg.is_bookmarked ? styles.actionBtnActive : ''}`}
                              onClick={() => handleBookmark(msg.id)}
                            >
                              <Bookmark size={13} />
                              {msg.is_bookmarked ? 'Saved' : 'Save'}
                            </button>
                          </div>

                          <div className={styles.msgActionGroup}>
                            <button
                              type="button"
                              className={`${styles.actionBtn} ${msg.feedback === 'thumbs_up' ? styles.actionBtnActive : ''}`}
                              onClick={() => dispatch(submitFeedback({ messageId: msg.id, feedback: 'thumbs_up' }))}
                              aria-label="Helpful response"
                            >
                              <ThumbsUp size={13} />
                            </button>
                            <button
                              type="button"
                              className={`${styles.actionBtn} ${msg.feedback === 'thumbs_down' ? styles.actionBtnDangerActive : ''}`}
                              onClick={() => dispatch(submitFeedback({ messageId: msg.id, feedback: 'thumbs_down' }))}
                              aria-label="Not helpful"
                            >
                              <ThumbsDown size={13} />
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                    </motion.div>
                  ))}
                </AnimatePresence>

                {loading && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`${styles.message} ${styles.messageAssistant}`}
                  >
                    <div className={styles.typing}>
                      <div className={styles.typingDots}>
                        <span />
                        <span />
                        <span />
                      </div>
                      <span>Retrieving CBIC statutes &amp; verifying citations...</span>
                    </div>
                  </motion.div>
                )}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>
        </div>

        {/* Dynamic Follow-up Chips */}
        {messages.length > 0 && suggestions.length > 0 && !loading && (
          <div className={styles.followupStrip}>
            {suggestions.slice(0, 4).map((s, idx) => (
              <button
                type="button"
                key={idx}
                className={styles.followupChip}
                onClick={() => sendText(s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <div
          className={`${styles.inputOuter} ${dragOverComposer ? styles.inputOuterDrag : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            if (!dragOverComposer) setDragOverComposer(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setDragOverComposer(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragOverComposer(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void uploadAndAttachFile(file);
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            style={{ display: 'none' }}
            aria-label="Upload PDF document"
          />

          {(attachedDoc || dragOverComposer) && (
            <div className={styles.attachmentTray}>
              {dragOverComposer && (
                <div className={styles.dragHintBanner}>
                  Drop PDF notice, return, or invoice here to index and query
                </div>
              )}

              {attachedDoc && (
                <div className={styles.attachmentRow}>
                  <div
                    className={`${styles.attachmentChip} ${
                      attachedDoc.status === 'ready'
                        ? styles.attachmentChipReady
                        : attachedDoc.status === 'error'
                        ? styles.attachmentChipError
                        : styles.attachmentChipUploading
                    }`}
                  >
                    {attachedDoc.status === 'uploading' ? (
                      <Loader2 size={15} className={styles.spinIcon} />
                    ) : attachedDoc.status === 'ready' ? (
                      <FileCheck2 size={15} />
                    ) : (
                      <AlertTriangle size={15} />
                    )}

                    <span className={styles.attachmentName} title={attachedDoc.filename}>
                      {attachedDoc.filename}
                    </span>

                    <span className={styles.attachmentMeta}>
                      {attachedDoc.status === 'uploading'
                        ? `Uploading & indexing (${formatFileSize(attachedDoc.fileSize)})...`
                        : attachedDoc.status === 'ready'
                        ? `Indexed · ${attachedDoc.chunksCount ?? 0} chunks`
                        : attachedDoc.error || 'Upload failed'}
                    </span>

                    {attachedDoc.ocrUsed && attachedDoc.status === 'ready' && (
                      <span className={styles.attachmentOcrBadge}>OCR</span>
                    )}

                    <button
                      type="button"
                      className={styles.attachmentRemoveBtn}
                      onClick={handleRemoveAttachment}
                      aria-label="Remove attached document"
                      title="Remove attachment"
                    >
                      <X size={14} />
                    </button>
                  </div>

                  {attachedDoc.status === 'ready' && !input.trim() && !loading && !awaitingAttachSend && (
                    <div className={styles.attachmentQuickActions}>
                      <button
                        type="button"
                        className={styles.attachmentPromptChip}
                        onClick={() =>
                          sendText(
                            `Summarize key GST findings and statutory sections in "${attachedDoc.filename}".`
                          )
                        }
                      >
                        Summarize PDF
                      </button>
                      <button
                        type="button"
                        className={styles.attachmentPromptChip}
                        onClick={() =>
                          sendText(
                            `Extract tax demand amounts, penalties, and compliance due dates from "${attachedDoc.filename}".`
                          )
                        }
                      >
                        Extract demand &amp; deadlines
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className={styles.inputContainer}>
            <button
              type="button"
              className={`${styles.attachBtn} ${
                attachedDoc?.status === 'ready' ? styles.attachBtnActive : ''
              }`}
              onClick={() => fileInputRef.current?.click()}
              disabled={loading || awaitingAttachSend || attachedDoc?.status === 'uploading'}
              aria-label="Attach PDF document"
              title="Attach PDF document (GST notice, return, invoice — max 10 MB, 20 pages)"
            >
              {attachedDoc?.status === 'uploading' ? (
                <Loader2 size={17} className={styles.spinIcon} />
              ) : (
                <Paperclip size={17} strokeWidth={1.85} />
              )}
              <span className={styles.attachLabel}>
                {attachedDoc?.status === 'uploading' ? 'Indexing...' : 'Attach'}
              </span>
            </button>

            <textarea
              ref={textareaRef}
              className={styles.textarea}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                attachedDoc?.status === 'ready'
                  ? `Ask about ${attachedDoc.filename} (or press Send to summarize)...`
                  : 'Ask about ITC rules, HSN/SAC rates, return due dates, or uploaded notices...'
              }
              rows={1}
              disabled={loading || awaitingAttachSend}
            />
            <Button
              onClick={() => sendText(input)}
              disabled={
                loading ||
                awaitingAttachSend ||
                attachedDoc?.status === 'error' ||
                (!input.trim() && !attachedDoc)
              }
              iconOnly
              aria-label="Send message"
            >
              {awaitingAttachSend ? (
                <Loader2 size={18} className={styles.spinIcon} />
              ) : (
                <Send size={18} strokeWidth={1.75} />
              )}
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
