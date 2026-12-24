import { Camera, Maximize2, Send, Sparkles, Undo2, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  calculateBasalTargets,
  formatChatDayLabel,
  formatHoursMinutes,
  formatLitersID,
  formatNumberID,
  formatTimestampHHMM,
  getDateISOFromTimestamp,
  getTodayISO,
} from '../lib/basal';
import { compressImageToBase64, sendCoachMessage } from '../lib/gemini';

interface CoachScreenProps {
  compactPanel?: boolean;
  onClosePanel?: () => void;
}

export function CoachScreen({ compactPanel = false, onClosePanel }: CoachScreenProps) {
  const {
    state,
    coachDraft,
    setCoachDraft,
    setScreen,
    appendChatMessage,
    applyCoachActions,
    undoCoachAction,
    showToast,
  } = useApp();

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [pendingImg, setPendingImg] = useState<{ base64: string; mimeType: string; dataUrl: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (coachDraft) {
      setInput(coachDraft);
      setCoachDraft('');
    }
  }, [coachDraft, setCoachDraft]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [state.chatMessages, sending]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToBase64(file);
      setPendingImg(compressed);
    } catch {
      showToast('Gagal membaca foto. Coba foto lain.');
    }
    e.target.value = '';
  };

  const handleSend = async (overrideText?: string) => {
    const textToSend = (overrideText ?? input).trim();
    if (!textToSend && !pendingImg) return;
    if (sending) return;

    if (!state.ai.apiKey.trim()) {
      showToast('Isi Gemini API Key dulu ya!');
      setScreen('setup-ai');
      return;
    }

    const img = pendingImg;
    setInput('');
    setPendingImg(null);
    setSending(true);

    appendChatMessage({
      role: 'user',
      text: textToSend || '📸 Tolong analisis foto makanan ini.',
      imageDataUrl: img?.dataUrl,
    });

    try {
      const res = await sendCoachMessage({
        apiKey: state.ai.apiKey,
        model: state.ai.model,
        text: textToSend,
        imageBase64: img?.base64,
        imageMimeType: img?.mimeType,
        state,
      });
      const records = applyCoachActions(res.actions);
      appendChatMessage({
        role: 'assistant',
        text: res.reply,
        actions: records.length > 0 ? records : undefined,
      });
      if (records.length > 0) {
        showToast(`${records.length} catatan otomatis tersimpan!`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi Gemini AI.';
      appendChatMessage({
        role: 'assistant',
        text: `Maaf bro, ada kendala koneksi ke Gemini: ${msg}`,
      });
    } finally {
      setSending(false);
    }
  };

  // Live context stats shown on Desktop full Coach view
  const today = getTodayISO();
  const targets = calculateBasalTargets(state.profile);
  const foodToday = state.foodLogs.filter((f) => f.date === today);
  const calIn = foodToday.reduce((s, f) => s + f.calories, 0);
  const protIn = foodToday.reduce((s, f) => s + f.proteinG, 0);
  const waterToday = state.waterByDate[today] || 0;
  const workoutsToday = state.workoutLogs.filter((w) => w.date === today);
  const sleepLatest = state.sleepLogs.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  const hc = state.habitConfig;
  const nicToday = (state.nicotineLogs || []).filter((n) => n.date === today);
  const cigToday = nicToday.filter((n) => n.type === 'cigarette').reduce((s, x) => s + x.count, 0);
  const vapeToday = nicToday.filter((n) => n.type === 'vape_session').reduce((s, x) => s + x.count, 0);

  const chatCore = (
    <div className="desk-coach-main">
      <div className="chat-scroll" ref={scrollRef}>
        {!state.ai.apiKey && (
          <div className="card card-sky">
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>Aktifkan Otak Gemini AI</div>
            <p className="subtext" style={{ fontSize: 11.5, marginBottom: 8 }}>
              Masukkan Gemini API Key gratis milikmu agar Coach bisa analisis foto makanan & mencatat log otomatis.
            </p>
            <button className="btn btn-primary btn-sm" onClick={() => setScreen('setup-ai')}>
              Setup API Key (2 mnt)
            </button>
          </div>
        )}

        {state.chatMessages.map((msg, idx) => {
          const msgDate = getDateISOFromTimestamp(msg.timestamp);
          const prevDate = idx > 0 ? getDateISOFromTimestamp(state.chatMessages[idx - 1].timestamp) : null;
          const showDayDivider = msgDate !== prevDate;

          return (
            <React.Fragment key={msg.id}>
              {showDayDivider && (
                <div className="chat-day-divider">{formatChatDayLabel(msgDate)}</div>
              )}
              <div className={`msg ${msg.role}`}>
                <div className="bubble">
                  {msg.imageDataUrl && <img src={msg.imageDataUrl} alt="Foto makanan" className="chat-photo" />}
                  {msg.actions && msg.actions.length > 0 && (
                    <div>
                      {msg.actions.map((act) => (
                        <div className={`auto-log-card ${act.kind}`} key={act.id}>
                          <div className="between">
                            <span style={{ fontSize: 11, fontWeight: 700, color: act.kind === 'sleep' ? 'var(--indigo)' : act.kind === 'workout' || act.kind === 'plan' ? 'var(--sky)' : act.kind === 'nicotine' ? 'var(--rose)' : 'var(--emerald)' }}>
                              ✓ {act.summaryTitle}
                            </span>
                            <div className="row" style={{ gap: 6 }}>
                              {act.metricBadge && (
                                <strong style={{ fontSize: 11, color: act.kind === 'food' ? 'var(--amber)' : act.kind === 'nicotine' ? 'var(--rose)' : 'var(--text-primary)' }}>
                                  {act.metricBadge}
                                </strong>
                              )}
                              {(act.refId || act.amountMl) && (
                                <button onClick={() => undoCoachAction(act)} title="Batalkan" style={{ color: 'var(--text-muted)' }}>
                                  <Undo2 size={12} />
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="muted" style={{ marginTop: 2 }}>{act.summaryMeta}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {msg.text}
                  <span className="bubble-time">{formatTimestampHHMM(msg.timestamp)}</span>
                </div>
              </div>
            </React.Fragment>
          );
        })}

        {sending && (
          <div className="msg assistant">
            <div className="bubble">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
          </div>
        )}
      </div>

      <div className="chip-strip">
        <button className="quick-chip" onClick={() => fileRef.current?.click()}>📸 Foto Makan</button>
        <button className="quick-chip" onClick={() => handleSend('Barusan makan nasi ayam bakar dan tempe orek')}>
          🍗 Log Warteg
        </button>
        <button className="quick-chip" onClick={() => handleSend('Semalam tidur jam 21:45 bangun jam 05:00')}>
          🌙 Catat Tidur
        </button>
        <button className="quick-chip" onClick={() => handleSend('Malam ini lembur, geser latihan jadi sesi ringan')}>
          ⚡ Lembur/Skip
        </button>
        {state.habitConfig?.smokeEnabled && (
          <button className="quick-chip" onClick={() => handleSend('Barusan merokok 1 batang')}>
            🚬 +1 Rokok
          </button>
        )}
        {state.habitConfig?.vapeEnabled && state.habitConfig.vapeMode !== 'cartridge' && (
          <button className="quick-chip" onClick={() => handleSend('Barusan nge-pod 1 sesi')}>
            💨 +1 Sesi Pod
          </button>
        )}
      </div>

      {pendingImg && (
        <div style={{ padding: '4px 14px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
          <img src={pendingImg.dataUrl} alt="Preview" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--emerald-border)' }} />
          <span className="muted" style={{ flex: 1 }}>Foto siap dianalisis Gemini</span>
          <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => setPendingImg(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <button
          type="button"
          className="icon-btn"
          style={{ borderRadius: '50%', width: 40, height: 40 }}
          onClick={() => fileRef.current?.click()}
          aria-label="Kirim foto makanan"
        >
          <Camera size={17} />
        </button>
        <input
          className="composer-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ceritakan makan/olahragamu..."
        />
        <button type="submit" className="send-btn" disabled={sending} aria-label="Kirim">
          <Send size={17} />
        </button>
      </form>
    </div>
  );

  return (
    <>
      <header className="chat-header">
        <div className="row" style={{ gap: 9 }}>
          <div className="coach-avatar">AI</div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800 }}>Coach Satu Persen</div>
            <div style={{ fontSize: 10.5, fontWeight: 600, color: state.ai.apiKey ? 'var(--emerald)' : 'var(--amber)' }}>
              ● {state.ai.apiKey ? `${state.ai.model} • Lokal` : 'API Key belum diisi'}
            </div>
          </div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {!compactPanel && <span className="badge badge-emerald">{state.ai.tone}</span>}
          {compactPanel && (
            <>
              <button
                className="icon-btn"
                style={{ width: 32, height: 32, borderRadius: 10 }}
                onClick={() => setScreen('coach')}
                title="Buka Layar Penuh"
              >
                <Maximize2 size={14} />
              </button>
              {onClosePanel && (
                <button
                  className="icon-btn"
                  style={{ width: 32, height: 32, borderRadius: 10 }}
                  onClick={onClosePanel}
                  title="Tutup Panel"
                >
                  <X size={15} />
                </button>
              )}
            </>
          )}
        </div>
      </header>

      {compactPanel ? (
        chatCore
      ) : (
        <div className="desk-coach-split">
          {chatCore}

          {/* Desktop Live Context Panel */}
          <aside className="desk-coach-context">
            <div className="card" style={{ padding: 13 }}>
              <div className="between" style={{ marginBottom: 6 }}>
                <span style={{ fontSize: 12.5, fontWeight: 800 }}>Konteks Live Hari Ini</span>
                <span className="badge badge-sky">Dibaca AI</span>
              </div>
              <div className="ctx-row">
                <span className="muted">Sisa Kalori</span>
                <strong style={{ color: 'var(--amber)' }}>
                  {formatNumberID(Math.max(0, targets.calorieTarget - calIn))} kkal
                </strong>
              </div>
              <div className="ctx-row">
                <span className="muted">Protein</span>
                <strong style={{ color: 'var(--emerald)' }}>{protIn} / {targets.proteinG}g</strong>
              </div>
              <div className="ctx-row">
                <span className="muted">Air Putih</span>
                <strong style={{ color: 'var(--sky)' }}>{formatLitersID(waterToday)} / {formatLitersID(targets.waterMl)} L</strong>
              </div>
              <div className="ctx-row">
                <span className="muted">Sesi Latihan</span>
                <strong>{workoutsToday.length} sesi</strong>
              </div>
              <div className="ctx-row">
                <span className="muted">Tidur Terakhir</span>
                <strong style={{ color: 'var(--indigo)' }}>
                  {sleepLatest ? formatHoursMinutes(sleepLatest.durationHours) : '-'}
                </strong>
              </div>
              {hc.smokeEnabled && (
                <div className="ctx-row">
                  <span className="muted">Rokok Hari Ini</span>
                  <strong style={{ color: cigToday > hc.dailySmokeLimit ? 'var(--rose)' : 'var(--text-primary)' }}>
                    {cigToday}/{hc.dailySmokeLimit} btg
                  </strong>
                </div>
              )}
              {hc.vapeEnabled && hc.vapeMode !== 'cartridge' && (
                <div className="ctx-row">
                  <span className="muted">Sesi Pod</span>
                  <strong style={{ color: vapeToday > hc.dailyVapeSessionLimit ? 'var(--rose)' : 'var(--text-primary)' }}>
                    {vapeToday}/{hc.dailyVapeSessionLimit} sesi
                  </strong>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="row" style={{ gap: 6, paddingLeft: 2 }}>
                <Sparkles size={14} color="#22C55E" />
                <span style={{ fontSize: 12, fontWeight: 700 }}>Prompt Analisis Cepat</span>
              </div>
              <button
                className="prompt-card-btn"
                onClick={() => handleSend('Evaluasi pola makan, protein, dan tidurku beberapa hari terakhir. Apa 1 hal paling penting yang harus aku perbaiki besok?')}
              >
                Evaluasi pola makan & tidur beberapa hari terakhir
              </button>
              <button
                className="prompt-card-btn"
                onClick={() => handleSend('Berdasarkan sisa kalori dan target protein hari ini, sarankan 2 pilihan makan malam gampang di warteg/ojol sebelum jam batas makan malam.')}
              >
                Rekomendasi makan malam sesuai sisa kalori
              </button>
              <button
                className="prompt-card-btn"
                onClick={() => handleSend('Lihat konsistensi latihanku minggu ini. Kapan aku siap naik intensitas lari atau push-up/pull-up?')}
              >
                Cek kesiapan naik level latihan
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
