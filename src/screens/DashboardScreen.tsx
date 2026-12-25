import { useState } from 'react';
import { Activity, BarChart3, CheckCircle2, ClipboardList, Hourglass, UserCheck, Users } from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { PageTitle } from '../components/Layout';
import { BandChip, EmptyState, StatCard, formatThaiDate } from '../components/ui';
import { navigate } from '../data/store';
import { useAllViews } from '../data/selectors';
import { STATUS_LABEL } from '../data/operations';
import { BARTHEL_ITEMS, MAX_ROUNDS } from '../clinical/barthel';
import { Delta } from './JourneyScreen';

export const SERIES_COLORS = ['#2F855A', '#E0A325', '#3B9AD9', '#D94F70', '#8A63D2', '#A66B3F', '#16A3A3', '#F08C3C', '#5A6B8C', '#7CB342'];

export function DashboardScreen() {
  const views = useAllViews();
  const [focus, setFocus] = useState<string>('all');

  if (views.length === 0) {
    return (
      <div>
        <PageTitle title="Dashboard นักกายภาพบำบัด" />
        <EmptyState
          icon={<BarChart3 size={30} />}
          title="ยังไม่มีข้อมูลผู้ป่วย"
          text="Dashboard แสดงเฉพาะข้อมูลจริงที่บันทึกในระบบ เริ่มต้นด้วยการลงทะเบียนผู้ป่วยและบันทึกผลประเมิน ADL"
          action={
            <button className="btn-primary" onClick={() => navigate('/patients')}>
              ไปหน้าผู้ป่วย
            </button>
          }
        />
      </div>
    );
  }

  const active = views.filter((v) => v.status === 'active').length;
  const completed = views.filter((v) => v.status === 'completed').length;
  const withScore = views.filter((v) => v.patient.currentADL !== null);
  const avg = withScore.length ? withScore.reduce((s, v) => s + (v.patient.currentADL as number), 0) / withScore.length : null;
  const avgInit = views.filter((v) => v.patient.initialADL !== null);
  const avgInitial = avgInit.length ? avgInit.reduce((s, v) => s + (v.patient.initialADL as number), 0) / avgInit.length : null;
  const totalAssess = views.reduce((s, v) => s + v.assessments.length, 0);
  const notAssessed = views.filter((v) => v.assessments.length === 0);
  const shown = focus === 'all' ? views : views.filter((v) => v.patient.patientId === focus);

  // ADL progress by round (only real points; missing rounds left empty)
  const maxRound = Math.max(1, ...shown.map((v) => v.assessments.length));
  const progress = Array.from({ length: maxRound }, (_, i) => {
    const row: Record<string, number | string> = { round: i + 1 };
    shown.forEach((v) => {
      const a = v.assessments[i];
      if (a) row[v.patient.patientId] = a.totalScore;
    });
    return row;
  });
  const overview = shown.map((v) => ({ id: v.patient.patientId, initial: v.patient.initialADL, current: v.patient.currentADL }));
  const completion = shown.map((v) => ({ id: v.patient.patientId, done: v.assessments.length, remaining: MAX_ROUNDS - v.assessments.length }));
  const single = focus !== 'all' ? shown[0] : null;
  const radar =
    single?.latest &&
    BARTHEL_ITEMS.map((i) => ({ item: i.en, pct: Math.round(((single.latest![i.key] as number) / i.max) * 100), first: single.assessments[0] ? Math.round(((single.assessments[0][i.key] as number) / i.max) * 100) : 0 }));

  return (
    <div>
      <PageTitle
        title="Dashboard นักกายภาพบำบัด"
        sub="ข้อมูลทั้งหมดคำนวณจากผลประเมินที่บันทึกจริงในระบบ"
        actions={
          <select className="input !w-auto" value={focus} onChange={(e) => setFocus(e.target.value)} aria-label="เลือกผู้ป่วย">
            <option value="all">ผู้ป่วยทั้งหมด</option>
            {views.map((v) => (
              <option key={v.patient.patientId} value={v.patient.patientId}>
                {v.patient.patientId}
              </option>
            ))}
          </select>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-4">
        <StatCard icon={<Users />} label="ผู้ป่วยทั้งหมด" value={views.length} sub="สูงสุด 10 ราย" />
        <StatCard icon={<Activity />} label="กำลังติดตาม" value={active} color="#3B9AD9" />
        <StatCard icon={<CheckCircle2 />} label="สิ้นสุดการติดตาม" value={completed} color="#E0A325" />
        <StatCard icon={<UserCheck />} label="ADL เฉลี่ย (ปัจจุบัน)" value={avg === null ? '–' : avg.toFixed(1)} sub={avgInitial === null ? undefined : `เริ่มต้นเฉลี่ย ${avgInitial.toFixed(1)}`} color="#8A63D2" />
        <StatCard icon={<ClipboardList />} label="การประเมินทั้งหมด" value={totalAssess} sub={`จาก ${views.length * MAX_ROUNDS} ครั้ง`} color="#16A3A3" />
        <StatCard icon={<Hourglass />} label="ยังไม่ได้ประเมิน" value={notAssessed.length} sub={notAssessed.map((v) => v.patient.patientId).join(', ') || 'ครบทุกราย'} color="#D94F70" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <div className="card p-4">
          <h3 className="font-display text-forest-dark">1. ADL Progress Chart</h3>
          <p className="text-xs text-stone-500 mb-2">คะแนน Barthel ADL รายครั้งของผู้ป่วยแต่ละราย</p>
          <div className="h-72">
            {totalAssess === 0 ? (
              <p className="text-stone-500 text-sm pt-10 text-center">ยังไม่มีผลประเมิน</p>
            ) : (
              <ResponsiveContainer>
                <LineChart data={progress} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="round" tickFormatter={(r) => `#${r}`} />
                  <YAxis domain={[0, 20]} ticks={[0, 4, 8, 12, 16, 20]} />
                  <Tooltip labelFormatter={(r) => `ครั้งที่ ${r}`} />
                  <Legend />
                  {shown.map((v) => (
                    <Line key={v.patient.patientId} type="monotone" dataKey={v.patient.patientId} stroke={SERIES_COLORS[views.indexOf(v) % 10]} strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
        <div className="card p-4">
          <h3 className="font-display text-forest-dark">2. Patient Recovery Overview</h3>
          <p className="text-xs text-stone-500 mb-2">ADL เริ่มต้นเทียบกับ ADL ปัจจุบัน</p>
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={overview} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis dataKey="id" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 20]} ticks={[0, 4, 8, 12, 16, 20]} />
                <Tooltip />
                <Legend />
                <Bar dataKey="initial" name="ADL เริ่มต้น" fill="#A66B3F" radius={[6, 6, 0, 0]} />
                <Bar dataKey="current" name="ADL ปัจจุบัน" fill="#2F855A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-4">
          <h3 className="font-display text-forest-dark">3. Assessment Completion Chart</h3>
          <p className="text-xs text-stone-500 mb-2">จำนวนครั้งที่ประเมินแล้วจาก 20 ครั้ง</p>
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={completion} layout="vertical" margin={{ top: 5, right: 10, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis type="number" domain={[0, MAX_ROUNDS]} ticks={[0, 5, 10, 15, 20]} />
                <YAxis type="category" dataKey="id" width={64} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="done" name="ประเมินแล้ว" stackId="a" fill="#FFC857" />
                <Bar dataKey="remaining" name="คงเหลือ" stackId="a" fill="#EDE6D6" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-4">
          {single ? (
            <>
              <h3 className="font-display text-forest-dark">รายข้อ Barthel – {single.patient.patientId}</h3>
              <p className="text-xs text-stone-500 mb-2">% ของคะแนนเต็มแต่ละข้อ: ครั้งแรก vs ล่าสุด</p>
              <div className="h-72">
                {radar ? (
                  <ResponsiveContainer>
                    <RadarChart data={radar} outerRadius="72%">
                      <PolarGrid />
                      <PolarAngleAxis dataKey="item" tick={{ fontSize: 10 }} />
                      <PolarRadiusAxis domain={[0, 100]} tick={false} />
                      <Radar name="ครั้งแรก" dataKey="first" stroke="#A66B3F" fill="#A66B3F" fillOpacity={0.2} />
                      <Radar name="ล่าสุด" dataKey="pct" stroke="#2F855A" fill="#2F855A" fillOpacity={0.35} />
                      <Legend />
                      <Tooltip />
                    </RadarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-stone-500 text-sm pt-10 text-center">ยังไม่มีผลประเมิน</p>
                )}
              </div>
            </>
          ) : (
            <>
              <h3 className="font-display text-forest-dark">กระจายตามระดับการพึ่งพา (ปัจจุบัน)</h3>
              <p className="text-xs text-stone-500 mb-2">ตามเกณฑ์ที่หน่วยงานกำหนด</p>
              <div className="space-y-2 mt-4">
                {views[0].criteria.bands.map((b) => {
                  const n = views.filter((v) => v.band?.label === b.label).length;
                  return (
                    <div key={b.label}>
                      <div className="flex justify-between text-sm mb-1">
                        <span>
                          {b.label} ({b.min}–{b.max})
                        </span>
                        <b>{n} ราย</b>
                      </div>
                      <div className="h-3 rounded-full bg-cream-dark/60 overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${(n / views.length) * 100}%`, background: b.color }} />
                      </div>
                    </div>
                  );
                })}
                <div className="text-xs text-stone-500">ยังไม่มีผลประเมิน: {views.filter((v) => !v.band).length} ราย</div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="card overflow-hidden">
        <h3 className="font-display text-forest-dark p-4 pb-2">รายงานแนวโน้มคะแนน ADL</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cream text-forest-dark">
              <tr>
                <th className="p-2 text-left">ผู้ป่วย</th>
                <th className="p-2 text-left">การวินิจฉัย</th>
                <th className="p-2">เริ่มต้น</th>
                <th className="p-2">ปัจจุบัน</th>
                <th className="p-2">เปลี่ยนแปลง</th>
                <th className="p-2">ครั้งที่ประเมิน</th>
                <th className="p-2 text-left">ประเมินล่าสุด</th>
                <th className="p-2 text-left">ระดับ</th>
                <th className="p-2 text-left">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {views.map((v) => (
                <tr key={v.patient.patientId} className={`border-t border-cream-dark cursor-pointer hover:bg-mint-light/40 ${focus === v.patient.patientId ? 'bg-mint-light/60' : ''}`} onClick={() => setFocus(v.patient.patientId)}>
                  <td className="p-2 font-display text-forest-dark">{v.patient.patientId}</td>
                  <td className="p-2">{v.patient.diagnosis}</td>
                  <td className="p-2 text-center">{v.patient.initialADL ?? '–'}</td>
                  <td className="p-2 text-center font-display text-forest">{v.patient.currentADL ?? '–'}</td>
                  <td className="p-2 text-center">
                    <Delta v={v.change} />
                  </td>
                  <td className="p-2 text-center">{v.assessments.length}/20</td>
                  <td className="p-2">{v.latest ? formatThaiDate(v.latest.assessmentDate) : '–'}</td>
                  <td className="p-2">
                    <BandChip band={v.band} />
                  </td>
                  <td className="p-2">{STATUS_LABEL[v.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-stone-500 p-3">คลิกแถวเพื่อดูข้อมูลเฉพาะราย</p>
      </div>
    </div>
  );
}
