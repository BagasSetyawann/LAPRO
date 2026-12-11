import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import { extractErrorMessage } from '../api/client';
import { useAuthConfig, useDevLogin, useGoogleLogin } from '../api/hooks';
import { useAuthStore } from '../stores/authStore';

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: { theme?: string; size?: string; width?: number; text?: string },
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

export function LoginPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const { data: authConfig } = useAuthConfig();
  const googleLogin = useGoogleLogin();
  const devLogin = useDevLogin();
  const googleButtonRef = useRef<HTMLDivElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      navigate(user.role === 'admin_kabupaten' ? '/dashboard' : '/settings', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    const clientId =
      authConfig?.googleClientId ||
      import.meta.env.VITE_GOOGLE_CLIENT_ID ||
      '876815187833-r19le30lekeov11g3q2nlhgkohgeik9k.apps.googleusercontent.com';

    let timer: number | undefined;

    const initGsi = () => {
      const gsi = window.google?.accounts?.id;
      if (!gsi || !googleButtonRef.current) return false;
      gsi.initialize({
        client_id: clientId,
        callback: async (res) => {
          setErrorMsg(null);
          try {
            const session = await googleLogin.mutateAsync(res.credential);
            if (session.user.role !== 'admin_kabupaten') {
              setErrorMsg(
                'Akun ini berstatus Petugas Lapangan. Silakan gunakan aplikasi Android LAPRO.',
              );
              return;
            }
            navigate('/dashboard', { replace: true });
          } catch (err) {
            setErrorMsg(extractErrorMessage(err));
          }
        },
      });
      googleButtonRef.current.innerHTML = '';
      gsi.renderButton(googleButtonRef.current, {
        theme: 'outline',
        size: 'large',
        width: 340,
        text: 'signin_with',
      });
      return true;
    };

    if (!initGsi()) {
      timer = window.setInterval(() => {
        if (initGsi() && timer) {
          window.clearInterval(timer);
        }
      }, 300);
    }

    return () => {
      if (timer) window.clearInterval(timer);
    };
  }, [authConfig?.googleClientId, googleLogin, navigate]);

  const handleDevLogin = async (email: string) => {
    setErrorMsg(null);
    try {
      const session = await devLogin.mutateAsync(email);
      if (session.user.role !== 'admin_kabupaten') {
        setErrorMsg(
          'Akun Petugas Lapangan tidak dapat membuka Dashboard Admin Kabupaten (403 Forbidden).',
        );
        return;
      }
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    }
  };

  const adminDevAccounts =
    authConfig?.accounts.filter((a) => a.role === 'admin_kabupaten') || [];

  return (
    <div className="min-h-screen bg-[#f6f7f5] text-[#141a17] flex flex-col justify-between p-6">
      <div className="max-w-md w-full mx-auto my-auto space-y-6">
        <div className="bg-white border border-[#d4dad6] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#0066a1] text-white flex items-center justify-center font-bold">
              L
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight">LAPRO BPS Parigi Moutong</h1>
              <p className="text-xs text-[#424a45]">
                Laporan Kegiatan Produksi · Satuan Kerja 7208
              </p>
            </div>
          </div>

          <div className="space-y-2 border-t border-[#d4dad6] pt-5">
            <h2 className="text-sm font-semibold">Masuk dengan Google Sign-In</h2>
            <p className="text-xs text-[#424a45] leading-relaxed">
              Identitas diverifikasi oleh Google dan hak akses divalidasi langsung terhadap
              database Admin Kabupaten BPS.
            </p>
          </div>

          <div className="flex justify-center min-h-[44px]" ref={googleButtonRef}>
            <span className="text-xs text-[#424a45] py-2">Memuat tombol Google Sign-In...</span>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg border border-[#ef4444]/40 bg-[#fee2e2] text-xs text-[#7f1d1d] font-medium">
              {errorMsg}
            </div>
          )}

          {authConfig?.devLoginEnabled && adminDevAccounts.length > 0 && (
            <div className="border-t border-[#d4dad6] pt-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0066a1]">
                <ShieldCheck className="w-4 h-4" />
                <span>Mode Pengembangan (Dev Quick-Login)</span>
              </div>
              <p className="text-[11px] text-[#424a45]">
                Hanya aktif saat <code className="font-mono-tabular">NODE_ENV=development</code>.
                Role diambil penuh dari database PostgreSQL.
              </p>
              <div className="space-y-2">
                {adminDevAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={devLogin.isPending}
                    onClick={() => handleDevLogin(acc.googleEmail)}
                    className="w-full text-left px-3.5 py-2.5 rounded-lg border border-[#d4dad6] bg-[#f6f7f5] hover:bg-[#eceee9] transition-colors flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#141a17]">{acc.name}</div>
                      <div className="text-[11px] font-mono-tabular text-[#424a45]">
                        {acc.googleEmail}
                      </div>
                    </div>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#0066a1] text-white">
                      Masuk
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="border-t border-[#d4dad6] pt-4 flex items-center justify-between text-xs text-[#424a45]">
            <a href="/landing.html" className="inline-flex items-center gap-1 hover:text-[#0066a1]">
              <span>Tentang LAPRO</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <span className="font-mono-tabular">Satker 7208</span>
          </div>
        </div>
      </div>
    </div>
  );
}
