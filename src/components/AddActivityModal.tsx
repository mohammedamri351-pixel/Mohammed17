import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  ListChecks,
  AlignRight,
  Zap,
  ClipboardCheck,
  Save
} from 'lucide-react';
import {
  ActivityItem,
  ActivityQuestion,
  GradingMode,
  QuestionType,
  SUBJECTS,
  SubjectName
} from '../types';
import { ActivityPayload } from '../api/platformApi';

interface DraftQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  points: string;
  options: string[];
  correctOptionIndex: number;
  correctAnswer: string;
}

interface AddActivityModalProps {
  isOpen: boolean;
  nextActivityNumber: number;
  editingActivity?: ActivityItem | null;
  onClose: () => void;
  onSaveActivity: (payload: ActivityPayload, editingId?: string) => Promise<void> | void;
}

function createEmptyQuestion(
  index: number,
  defaultType: QuestionType = 'text'
): DraftQuestion {
  return {
    id: `q-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    type: defaultType,
    prompt: '',
    points: '2',
    options: ['', '', ''],
    correctOptionIndex: 0,
    correctAnswer: ''
  };
}

function createInitialDraftQuestions(): DraftQuestion[] {
  return [
    createEmptyQuestion(0, 'text'),
    createEmptyQuestion(1, 'mcq')
  ];
}

function fromExistingQuestion(q: ActivityQuestion): DraftQuestion {
  const opts = q.options && q.options.length >= 2 ? [...q.options] : ['', '', ''];
  return {
    id: q.id,
    type: q.type === 'mcq' ? 'mcq' : 'text',
    prompt: q.prompt,
    points: String(q.points > 0 ? q.points : 1),
    options: opts,
    correctOptionIndex:
      typeof q.correctOptionIndex === 'number' &&
      q.correctOptionIndex >= 0 &&
      q.correctOptionIndex < opts.length
        ? q.correctOptionIndex
        : 0,
    correctAnswer: q.correctAnswer ?? ''
  };
}

export const AddActivityModal: React.FC<AddActivityModalProps> = ({
  isOpen,
  nextActivityNumber,
  editingActivity,
  onClose,
  onSaveActivity
}) => {
  const [subject, setSubject] = useState<SubjectName>('اللغة العربية');
  const [title, setTitle] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [pageNumber, setPageNumber] = useState('');
  const [description, setDescription] = useState('');
  const [gradingMode, setGradingMode] = useState<GradingMode>('auto');
  const [questions, setQuestions] = useState<DraftQuestion[]>(() =>
    createInitialDraftQuestions()
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isEditing = Boolean(editingActivity);

  useEffect(() => {
    if (!isOpen) return;
    if (editingActivity) {
      setSubject(editingActivity.subject);
      setTitle(editingActivity.title);
      setLessonTitle(editingActivity.lessonTitle || '');
      setPageNumber(editingActivity.pageNumber || '');
      setDescription(editingActivity.description || '');
      setGradingMode(editingActivity.gradingMode || 'manual');
      setQuestions(
        editingActivity.questions.length > 0
          ? editingActivity.questions.map(fromExistingQuestion)
          : createInitialDraftQuestions()
      );
    } else {
      setSubject('اللغة العربية');
      setTitle('');
      setLessonTitle('');
      setPageNumber('');
      setDescription('');
      setGradingMode('auto');
      setQuestions(createInitialDraftQuestions());
    }
    setErrorMsg(null);
    setIsSubmitting(false);
  }, [isOpen, editingActivity]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  const totalScore = useMemo(() => {
    const sum = questions.reduce((acc, q) => {
      const parsed = Number(q.points);
      return acc + (Number.isFinite(parsed) && parsed > 0 ? parsed : 0);
    }, 0);
    return Math.round(sum * 10) / 10;
  }, [questions]);

  if (!isOpen) return null;

  const isEnglish = subject === 'اللغة الإنجليزية';

  const updateQuestion = (index: number, patch: Partial<DraftQuestion>) => {
    setQuestions((prev) =>
      prev.map((q, idx) => (idx === index ? { ...q, ...patch } : q))
    );
    if (errorMsg) setErrorMsg(null);
  };

  const handleQuestionTypeChange = (index: number, nextType: QuestionType) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== index) return q;
        const options = q.options.length >= 2 ? q.options : ['', '', ''];
        return {
          ...q,
          type: nextType,
          options,
          correctOptionIndex:
            q.correctOptionIndex < options.length ? q.correctOptionIndex : 0
        };
      })
    );
    if (errorMsg) setErrorMsg(null);
  };

  const handleOptionChange = (qIdx: number, optIdx: number, value: string) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx) return q;
        const nextOptions = q.options.map((o, oIdx) => (oIdx === optIdx ? value : o));
        return { ...q, options: nextOptions };
      })
    );
    if (errorMsg) setErrorMsg(null);
  };

  const handleAddOption = (qIdx: number) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx || q.options.length >= 8) return q;
        return { ...q, options: [...q.options, ''] };
      })
    );
  };

  const handleRemoveOption = (qIdx: number, optIdx: number) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx || q.options.length <= 2) return q;
        const nextOptions = q.options.filter((_, oIdx) => oIdx !== optIdx);
        let nextCorrect = q.correctOptionIndex;
        if (optIdx === q.correctOptionIndex) {
          nextCorrect = 0;
        } else if (optIdx < q.correctOptionIndex) {
          nextCorrect = q.correctOptionIndex - 1;
        }
        return {
          ...q,
          options: nextOptions,
          correctOptionIndex: Math.min(nextCorrect, nextOptions.length - 1)
        };
      })
    );
  };

  const handleAddQuestionField = (questionType: QuestionType = 'text') => {
    setQuestions((prev) => [
      ...prev,
      createEmptyQuestion(prev.length, questionType)
    ]);
  };

  const handleRemoveQuestionField = (index: number) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedLesson = lessonTitle.trim();
    const rawPage = pageNumber.trim();

    if (!trimmedTitle) {
      setErrorMsg('يرجى إدخال اسم النشاط.');
      return;
    }
    if (!trimmedLesson) {
      setErrorMsg('يرجى إدخال عنوان الدرس.');
      return;
    }
    if (questions.length === 0) {
      setErrorMsg('يرجى إضافة سؤال واحد على الأقل للنشاط.');
      return;
    }

    const builtQuestions: ActivityQuestion[] = [];
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const prompt = q.prompt.trim();
      const points = Number(q.points);

      if (!prompt) {
        setErrorMsg(`يرجى كتابة نص السؤال رقم ${i + 1}.`);
        return;
      }
      if (!Number.isFinite(points) || points <= 0) {
        setErrorMsg(`يرجى تحديد درجة صحيحة (أكبر من صفر) للسؤال رقم ${i + 1}.`);
        return;
      }

      if (q.type === 'mcq') {
        const cleanedPairs = q.options
          .map((opt, origIdx) => ({ text: opt.trim(), origIdx }))
          .filter((item) => Boolean(item.text));

        if (cleanedPairs.length < 2) {
          setErrorMsg(
            `يجب كتابة خيارين على الأقل في سؤال الاختيار من متعدد رقم ${i + 1}.`
          );
          return;
        }

        const mappedCorrectIdx = cleanedPairs.findIndex(
          (item) => item.origIdx === q.correctOptionIndex
        );
        if (mappedCorrectIdx < 0) {
          setErrorMsg(
            `يرجى كتابة نص الخيار المحدد كإجابة صحيحة في السؤال رقم ${i + 1}.`
          );
          return;
        }

        builtQuestions.push({
          id: q.id,
          type: 'mcq',
          prompt,
          points: Math.round(points * 10) / 10,
          options: cleanedPairs.map((item) => item.text),
          correctOptionIndex: mappedCorrectIdx
        });
      } else {
        const correctAnswer = q.correctAnswer.trim();
        if (gradingMode === 'auto' && !correctAnswer) {
          setErrorMsg(
            `في وضع التصحيح التلقائي يجب تحديد الإجابة الصحيحة للسؤال رقم ${i + 1}.`
          );
          return;
        }
        builtQuestions.push({
          id: q.id,
          type: 'text',
          prompt,
          points: Math.round(points * 10) / 10,
          ...(correctAnswer ? { correctAnswer } : {})
        });
      }
    }

    const formattedPage = rawPage
      ? rawPage.includes('صفحة')
        ? rawPage
        : `صفحة ${rawPage}`
      : 'صفحة 1';

    const payload: ActivityPayload = {
      title: trimmedTitle,
      subject,
      lessonTitle: trimmedLesson,
      pageNumber: formattedPage,
      description:
        description.trim() ||
        `نشاط تطبيقي في درس "${trimmedLesson}" لمادة ${subject} (${formattedPage}) وفق المنهج العماني للصف السابع.`,
      gradingMode,
      questions: builtQuestions
    };

    try {
      setIsSubmitting(true);
      await onSaveActivity(payload, editingActivity?.id);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر حفظ النشاط، يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-activity-title"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] bg-[#0F172A] border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 id="add-activity-title" className="text-xl font-bold font-display text-white">
              {isEditing ? 'تعديل النشاط والاختبار' : 'إنشاء نشاط أو اختبار جديد'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              الصف السابع · الفصل الدراسي الأول (المنهج العماني)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="إغلاق"
            className="min-h-[40px] min-w-[40px] rounded-lg bg-[#16213A] hover:bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {/* Subject Selection */}
          <div>
            <span className="block text-sm font-medium text-slate-200 mb-2">
              المادة الدراسية
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {SUBJECTS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSubject(item)}
                  aria-pressed={subject === item}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    subject === item
                      ? 'bg-sky-500/15 border-sky-400 text-sky-300'
                      : 'bg-[#0B1120] border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {/* Activity Name & Lesson Title & Page */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="new-activity-title" className="block text-sm font-medium text-slate-200 mb-1.5">
                اسم النشاط
              </label>
              <input
                id="new-activity-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder={`مثال: نشاط ${nextActivityNumber}: اختبار الوحدة الأولى`}
                autoFocus
                className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25"
              />
            </div>

            <div>
              <label htmlFor="new-activity-page" className="block text-sm font-medium text-slate-200 mb-1.5">
                رقم الصفحة (اختياري)
              </label>
              <input
                id="new-activity-page"
                type="text"
                value={pageNumber}
                onChange={(e) => {
                  setPageNumber(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="مثال: صفحة 25"
                className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="new-activity-lesson" className="block text-sm font-medium text-slate-200 mb-1.5">
                عنوان الدرس
              </label>
              <input
                id="new-activity-lesson"
                type="text"
                value={lessonTitle}
                onChange={(e) => {
                  setLessonTitle(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="مثال: الجملة الاسمية / Present Simple"
                dir="auto"
                className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25"
              />
            </div>

            <div>
              <label htmlFor="new-activity-desc" className="block text-sm font-medium text-slate-200 mb-1.5">
                وصف النشاط وتعليماته
              </label>
              <input
                id="new-activity-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="مثال: أجب عن جميع الأسئلة ثم اضغط إنهاء النشاط..."
                className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25"
              />
            </div>
          </div>

          {/* Grading Mode Selection */}
          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-200">
              طريقة التصحيح
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setGradingMode('auto');
                  if (errorMsg) setErrorMsg(null);
                }}
                aria-pressed={gradingMode === 'auto'}
                className={`p-3.5 rounded-xl border text-right transition-colors cursor-pointer flex items-start gap-3 ${
                  gradingMode === 'auto'
                    ? 'bg-sky-500/15 border-sky-400 text-white'
                    : 'bg-[#0B1120] border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <Zap
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    gradingMode === 'auto' ? 'text-sky-400' : 'text-slate-400'
                  }`}
                />
                <div>
                  <p className="font-bold text-sm">التصحيح التلقائي</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    يقارن النظام إجابة الطالب بالإجابة الصحيحة ويُظهر النتيجة والدرجة فوراً.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setGradingMode('manual');
                  if (errorMsg) setErrorMsg(null);
                }}
                aria-pressed={gradingMode === 'manual'}
                className={`p-3.5 rounded-xl border text-right transition-colors cursor-pointer flex items-start gap-3 ${
                  gradingMode === 'manual'
                    ? 'bg-sky-500/15 border-sky-400 text-white'
                    : 'bg-[#0B1120] border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <ClipboardCheck
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    gradingMode === 'manual' ? 'text-sky-400' : 'text-slate-400'
                  }`}
                />
                <div>
                  <p className="font-bold text-sm">التصحيح اليدوي بواسطة المعلم</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    يرسل الطالب إجاباته وتبقى بانتظار تصحيحك ووضع الدرجات يدوياً.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Summary Strip: Question Count & Total Score */}
          <div className="bg-[#11192C] border border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span className="text-slate-300">
                عدد الأسئلة:{' '}
                <strong className="font-mono-num text-white">{questions.length}</strong>
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-300">
                الدرجة الكلية للاختبار:{' '}
                <strong className="font-mono-num text-sky-400">{totalScore} درجة</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleAddQuestionField('text')}
                className="min-h-[36px] px-3 py-1.5 bg-[#16213A] hover:bg-sky-500 text-sky-300 hover:text-slate-950 border border-sky-500/30 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة سؤال كتابة</span>
              </button>

              <button
                type="button"
                onClick={() => handleAddQuestionField('mcq')}
                className="min-h-[36px] px-3 py-1.5 bg-[#16213A] hover:bg-sky-500 text-sky-300 hover:text-slate-950 border border-sky-500/30 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة سؤال اختياري</span>
              </button>
            </div>
          </div>

          {/* Dynamic Questions Builder */}
          <div className="space-y-4">
            {questions.map((question, qIdx) => (
              <div
                key={question.id}
                className="bg-[#11192C] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4"
              >
                {/* Question Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold font-display text-sky-400 font-mono-num">
                      السؤال {qIdx + 1}
                    </span>

                    <div className="flex items-center gap-1 p-0.5 bg-[#0B1120] border border-slate-800 rounded-lg">
                      <button
                        type="button"
                        onClick={() => handleQuestionTypeChange(qIdx, 'text')}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          question.type === 'text'
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <AlignRight className="w-3.5 h-3.5" />
                        <span>إجابة يكتبها الطالب</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleQuestionTypeChange(qIdx, 'mcq')}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          question.type === 'mcq'
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <ListChecks className="w-3.5 h-3.5" />
                        <span>اختيار من متعدد</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <label
                      htmlFor={`q-points-${question.id}`}
                      className="text-xs font-medium text-slate-300"
                    >
                      الدرجة:
                    </label>
                    <input
                      id={`q-points-${question.id}`}
                      type="number"
                      min="0.5"
                      max="100"
                      step="0.5"
                      value={question.points}
                      onChange={(e) => updateQuestion(qIdx, { points: e.target.value })}
                      className="w-20 bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-lg px-2.5 py-1.5 text-sm font-mono-num text-white text-center focus:outline-none"
                    />

                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveQuestionField(qIdx)}
                        aria-label={`حذف السؤال ${qIdx + 1}`}
                        className="min-h-[34px] min-w-[34px] rounded-lg bg-[#0B1120] border border-slate-800 hover:border-red-500/50 text-slate-400 hover:text-red-300 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Question Prompt */}
                <div>
                  <label
                    htmlFor={`q-prompt-${question.id}`}
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    نص السؤال
                  </label>
                  <input
                    id={`q-prompt-${question.id}`}
                    type="text"
                    value={question.prompt}
                    onChange={(e) => updateQuestion(qIdx, { prompt: e.target.value })}
                    placeholder={
                      isEnglish
                        ? question.type === 'mcq'
                          ? 'Example: Choose the correct verb: She ___ to school.'
                          : 'Example: What is your name?'
                        : question.type === 'mcq'
                          ? `مثال (سؤال اختياري ${qIdx + 1}): اختر الإجابة الصحيحة مما يلي...`
                          : `مثال (سؤال كتابي ${qIdx + 1}): اكتب إجابتك عن السؤال التالي...`
                    }
                    dir={isEnglish ? 'auto' : 'rtl'}
                    className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25"
                  />
                </div>

                {/* Answer Key / Options */}
                {question.type === 'text' ? (
                  <div>
                    <label
                      htmlFor={`q-answer-${question.id}`}
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      الإجابة الصحيحة{' '}
                      <span className="text-slate-400">
                        {gradingMode === 'auto'
                          ? '(مطلوبة للمقارنة في التصحيح التلقائي)'
                          : '(اختياري - مرجع للمعلم أثناء التصحيح اليدوي)'}
                      </span>
                    </label>
                    <input
                      id={`q-answer-${question.id}`}
                      type="text"
                      value={question.correctAnswer}
                      onChange={(e) =>
                        updateQuestion(qIdx, { correctAnswer: e.target.value })
                      }
                      placeholder={
                        isEnglish
                          ? 'اكتب الإجابة النموذجية الدقيقة...'
                          : 'اكتب الإجابة الصحيحة المتوقعة من الطالب...'
                      }
                      dir={isEnglish ? 'auto' : 'rtl'}
                      className="w-full bg-[#0B1120] border border-slate-700 focus:border-emerald-400 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-300">
                        الاختيارات (اضغط على الدائرة بجانب الإجابة الصحيحة لتحديدها)
                      </span>
                      {question.options.length < 8 && (
                        <button
                          type="button"
                          onClick={() => handleAddOption(qIdx)}
                          className="text-xs font-semibold text-sky-400 hover:text-sky-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة اختيار</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-2">
                      {question.options.map((optText, optIdx) => {
                        const isSelectedCorrect = question.correctOptionIndex === optIdx;
                        return (
                          <div key={optIdx} className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateQuestion(qIdx, { correctOptionIndex: optIdx })
                              }
                              aria-pressed={isSelectedCorrect}
                              title="تحديد كإجابة صحيحة"
                              className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                                isSelectedCorrect
                                  ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300'
                                  : 'bg-[#0B1120] border-slate-700 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>{isSelectedCorrect ? 'إجابة صحيحة' : `خيار ${optIdx + 1}`}</span>
                            </button>

                            <input
                              type="text"
                              value={optText}
                              onChange={(e) =>
                                handleOptionChange(qIdx, optIdx, e.target.value)
                              }
                              placeholder={`اكتب نص الاختيار ${optIdx + 1}...`}
                              dir={isEnglish ? 'auto' : 'rtl'}
                              className="flex-1 bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none"
                            />

                            {question.options.length > 2 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveOption(qIdx, optIdx)}
                                aria-label={`حذف الاختيار ${optIdx + 1}`}
                                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#0B1120] border border-slate-800 hover:border-red-500/50 text-slate-400 hover:text-red-300 flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {/* Bottom Quick-Add Bar for Adding Unlimited Questions */}
            <div className="bg-[#0B1120] border border-dashed border-slate-700 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-xs sm:text-sm text-slate-300 font-medium">
                هل تريد إضافة المزيد من الأسئلة للنشاط؟
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAddQuestionField('text')}
                  className="min-h-[38px] px-4 py-1.5 bg-[#16213A] hover:bg-sky-500 text-sky-300 hover:text-slate-950 border border-sky-500/35 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <AlignRight className="w-4 h-4 shrink-0" />
                  <span>+ سؤال كتابة</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAddQuestionField('mcq')}
                  className="min-h-[38px] px-4 py-1.5 bg-[#16213A] hover:bg-sky-500 text-sky-300 hover:text-slate-950 border border-sky-500/35 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ListChecks className="w-4 h-4 shrink-0" />
                  <span>+ سؤال اختيار من متعدد</span>
                </button>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 bg-red-950/70 border border-red-500/50 text-red-200 rounded-xl px-4 py-3 text-sm"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-800/80">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[42px] px-4 py-2 text-sm font-medium text-slate-300 hover:text-white bg-slate-800/70 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[42px] px-5 py-2 bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-bold text-sm rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              {isEditing ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>
                {isSubmitting
                  ? 'جاري الحفظ...'
                  : isEditing
                    ? 'حفظ التعديلات'
                    : 'حفظ ونشر النشاط'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
