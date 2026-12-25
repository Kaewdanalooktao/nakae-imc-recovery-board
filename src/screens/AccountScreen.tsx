import { useState } from 'react';
import { CheckCircle2, CloudOff, Database, Download, LogIn, LogOut, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { PageTitle } from '../components/Layout';
import { Field } from '../components/ui';
import { navigate, useStore } from '../data/store';
import { exportJSON } from '../data/export';
import { repository } from '../data/repository';

export function AccountScreen() {
  const { cloud, db, confirm } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!cloud.email)
    return (
      <div className="max-w-lg mx-auto">
        <PageTitle title="เข้าสู่ระบบ Admin" sub="ข้อมูลผู้ป่วยและผลประเมินเปิดดูได้เฉพาะ Admin" />
        <form
          className="card p-5 sm:p-6 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            const err = await cloud.signIn(email, password);
            setBusy(false);
            setPassword('');
            if (err) setError(err);
            else if (window.location.hash.startsWith('#/account')) navigate('/patients');
          }}
        >
          <Field label="ชื่อผู้ใช้หรืออีเมล" required>
            <input className="input" type="text" autoCapitalize="none" spellCheck={false} autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="รหัสผ่าน" required>
            <input className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <p role="alert" className="rounded-xl bg-[#FDECEC] text-[#A83A3A] px-3 py-2">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>
            <LogIn size={19} /> {busy ? 'กำลังเข้าสู่ระบบ' : 'เข้าสู่ระบบ'}
          </button>
          <p className="text-sm text-stone-600">ไม่ต้องเข้าสู่ระบบก็เล่นเกมตอบคำถาม ดูแผนที่ และฝึกอบรมได้</p>
        </form>
      </div>
    );

  const off = cloud.status === 'offline';
  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <PageTitle title="ฐานข้อมูลกลาง" sub={cloud.email} />
      <div className="card p-5 flex items-start gap-3">
        {off ? <CloudOff className="text-gold-dark shrink-0 mt-1" /> : <CheckCircle2 className="text-forest shrink-0 mt-1" />}
        <div className="min-w-0">
          <div className="font-display text-lg text-forest-dark">
            {off ? 'ออฟไลน์ ข้อมูลเก็บไว้ในเครื่องก่อน' : cloud.status === 'synced' ? 'ข้อมูลตรงกับฐานข้อมูลแล้ว' : 'กำลังเชื่อมต่อ'}
          </div>
          <p className="text-stone-600">
            {off ? `มี ${cloud.waiting} รายการรอส่ง ระบบจะส่งให้เองเมื่อเชื่อมต่อได้` : `ผู้ป่วย ${db.patients.length} ราย ผลประเมิน ${db.assessments.length} ครั้ง`}
          </p>
        </div>
      </div>
      {cloud.localPatients > 0 && db.patients.length === 0 && cloud.status === 'synced' && (
        <div className="card p-5 border-2 !border-gold">
          <div className="font-display text-lg text-forest-dark flex items-center gap-2"><Database size={20} /> พบข้อมูลเดิมในเครื่องนี้ {cloud.localPatients} ราย</div>
          <p className="text-stone-600 mb-3">ฐานข้อมูลกลางยังว่างอยู่ ย้ายข้อมูลเดิมขึ้นไปใช้ต่อได้ แล้วระบบจะลบออกจากเครื่องนี้</p>
          <button className="btn-gold" onClick={() => void cloud.uploadLocal()}><UploadCloud size={19} /> ย้ายข้อมูลขึ้นฐานข้อมูล</button>
        </div>
      )}
      {cloud.localPatients > 0 && db.patients.length > 0 && cloud.status === 'synced' && (
        <div className="card p-5">
          <div className="font-display text-lg text-forest-dark flex items-center gap-2"><Database size={20} /> มีข้อมูลเก่าค้างในเครื่องนี้ {cloud.localPatients} ราย</div>
          <p className="text-stone-600 mb-3">ข้อมูลชุดนี้บันทึกไว้ก่อนเข้าสู่ระบบ ดาวน์โหลดเก็บไว้ แล้วลบออกจากเครื่องที่ใช้ร่วมกัน</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-light" onClick={() => exportJSON(repository.load())}><Download size={18} /> ดาวน์โหลดข้อมูลเก่า</button>
            <button className="btn-light" onClick={async () => { if ((await confirm({ title: 'ลบข้อมูลเก่าในเครื่องนี้?', message: <p>ลบแล้วกู้คืนไม่ได้ ข้อมูลในฐานข้อมูลกลางไม่ได้รับผลกระทบ</p>, danger: true, confirmText: 'ลบข้อมูลเก่า' })).ok) cloud.clearLocal(); }}><Trash2 size={18} /> ลบออกจากเครื่องนี้</button>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button className="btn-light" onClick={() => void cloud.syncNow()}><RefreshCw size={18} /> ซิงก์ตอนนี้</button>
        <button className="btn-light" onClick={() => void cloud.signOut()}><LogOut size={18} /> ออกจากระบบ</button>
      </div>
      <p className="text-sm text-stone-600">เมื่อออกจากระบบ ข้อมูลจากฐานข้อมูลกลางจะถูกลบออกจากเครื่องนี้ ใช้รหัสผู้ป่วยแทนชื่อจริงเสมอ</p>
    </div>
  );
}
