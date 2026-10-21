import { router } from 'expo-router';

import { ProfileForm } from '@/components/profile-form';

export default function Perfil() {
  return <ProfileForm submitLabel="Guardar cambios" onSaved={() => router.back()} />;
}
