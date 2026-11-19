import home from '@/assets/app-home-screen.jpg';
import upload from '@/assets/app-upload-screen.jpg';

const screens = { home: { src: home, label: 'Home' }, upload: { src: upload, label: 'Upload' } };

export function WebsiteAppPreview({ screen = 'home' }: { screen?: keyof typeof screens }) {
  const s = screens[screen];
  return <div className="website-phone website-phone-shot">
    <img src={s.src} alt={`Tanyora app ${s.label} screen`} loading="lazy" />
  </div>;
}
