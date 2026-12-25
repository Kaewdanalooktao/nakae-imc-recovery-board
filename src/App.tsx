import { useEffect } from 'react';
import { UserX } from 'lucide-react';
import { Layout } from './components/Layout';
import { ConfirmDialog, EmptyState, Toasts } from './components/ui';
import { navigate, useRoute, useStore } from './data/store';
import { usePatientView } from './data/selectors';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { PatientsScreen } from './screens/PatientsScreen';
import { CharacterScreen } from './screens/CharacterScreen';
import { MapScreen } from './screens/MapScreen';
import { AssessScreen } from './screens/AssessScreen';
import { JourneyScreen } from './screens/JourneyScreen';
import { AchievementsScreen } from './screens/AchievementsScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { ReportScreen } from './screens/ReportScreen';
import { AccountScreen } from './screens/AccountScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { ExploreScreen } from './screens/ExploreScreen';
import { QuizScreen } from './screens/QuizScreen';
import { TrainingScreen } from './screens/TrainingScreen';

const PUBLIC = [undefined, 'account', 'quiz', 'map', 'training'];

function PatientRoutes({ route }: { route: string[] }) {
  const { db, apply } = useStore();
  const view = usePatientView(route[1]);
  const tab = route[2] ?? 'map';

  useEffect(() => {
    if (view && db.settings.lastPatientId !== view.patient.patientId)
      apply((d) => ({ ...d, settings: { ...d.settings, lastPatientId: view.patient.patientId } }));
  }, [view, db.settings.lastPatientId, apply]);

  if (!view)
    return (
      <Layout route={route}>
        <EmptyState
          icon={<UserX size={30} />}
          title={`ไม่พบผู้ป่วย ${route[1] ?? ''}`}
          text="ผู้ป่วยอาจถูกลบหรือยังไม่ได้ลงทะเบียน"
          action={
            <button className="btn-primary" onClick={() => navigate('/patients')}>
              ไปหน้าผู้ป่วย
            </button>
          }
        />
      </Layout>
    );

  const pid = view.patient.patientId;
  if (tab === 'map')
    return (
      <Layout route={route} fullBleed>
        <MapScreen key={pid} view={view} />
      </Layout>
    );
  return (
    <Layout route={route}>
      {tab === 'assess' && <AssessScreen key={pid} view={view} />}
      {tab === 'journey' && <JourneyScreen view={view} />}
      {tab === 'achievements' && <AchievementsScreen view={view} />}
      {tab === 'profile' && <ProfileScreen view={view} />}
      {tab === 'character' && <CharacterScreen key={pid} patient={view.patient} />}
    </Layout>
  );
}

export default function App() {
  const route = useRoute();
  const { cloud } = useStore();
  // Everything else shows patient records, so it needs the Admin account.
  const locked = !PUBLIC.includes(route[0]) && !cloud.email;
  let page;
  switch (locked ? 'locked' : route[0]) {
    case 'locked':
      page = <Layout route={route}>{cloud.ready ? <AccountScreen /> : <div className="flex justify-center py-24"><div className="loader-coin" aria-label="กำลังโหลด" /></div>}</Layout>;
      break;
    case 'quiz':
      page = <Layout route={route}><QuizScreen code={route[1]} /></Layout>;
      break;
    case 'map':
      page = <Layout route={route} fullBleed><ExploreScreen /></Layout>;
      break;
    case 'training':
      page = <Layout route={route}><TrainingScreen role={route[1]} /></Layout>;
      break;
    case undefined:
      page = <WelcomeScreen />;
      break;
    case 'patient':
      page = <PatientRoutes route={route} />;
      break;
    case 'dashboard':
      page = (
        <Layout route={route}>
          <DashboardScreen />
        </Layout>
      );
      break;
    case 'report':
      page = (
        <Layout route={route}>
          <ReportScreen />
        </Layout>
      );
      break;
    case 'account':
      page = (
        <Layout route={route}>
          <AccountScreen />
        </Layout>
      );
      break;
    case 'settings':
      page = (
        <Layout route={route}>
          <SettingsScreen />
        </Layout>
      );
      break;
    default:
      page = (
        <Layout route={route}>
          <PatientsScreen />
        </Layout>
      );
  }
  return (
    <>
      {page}
      <Toasts />
      <ConfirmDialog />
    </>
  );
}
