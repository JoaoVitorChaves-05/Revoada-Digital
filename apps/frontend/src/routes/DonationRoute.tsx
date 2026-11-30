import { useNavigate } from 'react-router-dom';
import { DonationScreen } from '../pages/auth/DonationScreen';

export function DonationRoute() {
  const navigate = useNavigate();

  return (
    <DonationScreen
      onBack={() => navigate('/')}
      onCheckout={(url) => window.location.assign(url)}
    />
  );
}
