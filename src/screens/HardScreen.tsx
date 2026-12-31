import { useState } from 'react';
import CheckBox from '../ui/CheckBox';
import HelpButton from '../ui/HelpButton';
import Icon from '../ui/Icon';
import SectionHead from '../ui/SectionHead';
import Segment from '../ui/Segment';
import {
  GRADES,
  Grade,
  HARD_AREAS,
  HARD_STUDENTS,
  HardSort,
  canEx6,
  elephLeft,
  hardGradeOf,
  hardTodoStudents,
  nextStep,
} from '../model/records';
import { HardView, setLocal, setHardGrade, useStore } from '../store/store';
import Ex6Check from './Ex6Check';
import GradeText from './GradeText';
import PickSheet from './PickSheet';
import { hardText } from '../text';

const VIEWS: { value: HardView; label: string }[] = [
  { value: 'stage', label: 'ステージごと' },
  { value: 'student', label: '生徒ごと' },
];

const SORTS: { value: HardSort; label: string }[] = [
  { value: 'name', label: '名前順' },
  { value: 'grade', label: '★順' },
];

/** その生徒の神名文字が出る所。「Hard 5・12」 */
const dropAreas = (student: string) =>
  `Hard ${HARD_STUDENTS.find((s) => s.student === student)?.areas.join('・') ?? ''}`;

/** Hard で神名文字が出る生徒。押すと固有の段階 (と EX スキル Lv.6) を選ぶ */
export default function HardScreen() {
  const doc = useStore((s) => s.doc);
  const view = useStore((s) => s.local.hardView);
  const sort = useStore((s) => s.local.hardSort);
  const todoOnly = useStore((s) => s.local.hardTodo);
  const [pick, setPick] = useState<string | null>(null);

  const todo = hardTodoStudents(doc, sort);
  const done = (student: string) => elephLeft(doc, student, hardGradeOf(doc, student)) === 0;
  const next = (student: string) => {
    const step = nextStep(doc, student, hardGradeOf(doc, student));
    return step && hardText.next(step.need, step.to);
  };
  const ex6 = (student: string) => (canEx6(student) ? `EX6${doc.ex6[student]?.v ? '済' : '未'}` : '');
  const areas = todoOnly ? HARD_AREAS.filter((a) => !a.students.every(done)) : HARD_AREAS;

  return (
    <div className="screen rec-hard">
      <Segment label="並べ方" options={VIEWS} value={view} onChange={(v) => setLocal({ hardView: v })} />
      <div className="panel hard-done">
        <div className="row">
          <span className="help">完凸した生徒</span>
          <span className="hard-num">
            {HARD_STUDENTS.length - todo.length} / {HARD_STUDENTS.length}人
          </span>
        </div>
      </div>

      {view === 'student' && todo.length > 0 && (
        <section className="section">
          <SectionHead
            title="完凸していない生徒"
            help={<HelpButton title="必要な神名文字" text={hardText.help} />}
          />
          <div className="hard-sort">
            <Segment label="並び順" options={SORTS} value={sort} onChange={(v) => setLocal({ hardSort: v })} />
          </div>
          <ul className="panel rec-list">
            {todo.map((s) => {
              const step = next(s.student);
              return (
                <li key={s.student}>
                  <button className="hard-who" onClick={() => setPick(s.student)}>
                    <span className="hard-main">
                      <span className="hard-name">{s.student}</span>
                      <span className="muted">{dropAreas(s.student)}</span>
                    </span>
                    <span className="hard-left">
                      {step && (
                        <span className="hard-num">
                          <GradeText text={step} />
                        </span>
                      )}
                      <span className="muted">
                        <GradeText text={s.grade ?? '未設定'} /> {ex6(s.student)}
                      </span>
                    </span>
                    <Icon name="right" size={16} strokeWidth={3} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {view === 'stage' && (
        <>
          <div className="hard-check">
            <CheckBox checked={todoOnly} onChange={() => setLocal({ hardTodo: !todoOnly })}>
              {hardText.hideDone}
            </CheckBox>
          </div>
          {areas.length > 0 && (
            <section className="section">
              <SectionHead title="Hard" />
              <div className="panel hard-list">
                {areas.map((a) => (
                  <div key={a.area} className="hard-row">
                    <span className="hard-area">{a.area}</span>
                    {a.students.map((student, k) => {
                      const grade = hardGradeOf(doc, student);
                      const isDone = done(student);
                      const state = isDone ? '完凸' : (grade ?? '未設定');
                      const step = next(student);
                      return (
                        <button
                          key={k}
                          className={`hard-student${isDone ? ' done' : ''}`}
                          onClick={() => setPick(student)}
                          aria-label={`Hard ${a.area}-${k + 1} ${student}: ${state}${step ? ` ${step}` : ''} ${ex6(student)}`}
                        >
                          {/* 「イロハ（水着）」は括弧の前で改行する */}
                          <span className="hard-cell-name">{student.replace('（', '\n（')}</span>
                          <span className="hard-cell-state">
                            <span>
                              <GradeText text={state} />
                            </span>
                            {step && (
                              <>
                                {' '}
                                <span>
                                  {/* マスが狭いので、★を並べずに数を書く */}
                                  <GradeText text={step} inside />
                                </span>
                              </>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {(view === 'student' ? todo : areas).length === 0 && (
        <div className="panel empty">
          <p className="empty-title">{hardText.allDone}</p>
        </div>
      )}

      <PickSheet<Grade>
        open={pick !== null}
        title={pick ?? ''}
        note={pick ? dropAreas(pick) : undefined}
        options={GRADES}
        value={pick ? hardGradeOf(doc, pick) : undefined}
        onPick={(g) => pick && setHardGrade(pick, g)}
        onClose={() => setPick(null)}
      >
        <Ex6Check student={pick} />
      </PickSheet>
    </div>
  );
}
