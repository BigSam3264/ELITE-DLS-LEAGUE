import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2, Lock } from 'lucide-react';
import {
  CLUB_COUNTRIES,
  CLUB_LOGOS,
  CLUB_LOGOS_BY_ID,
  type ClubCountry,
} from '../data/clubCatalog';
import type { RegisteredTeam } from '../types/league';
import { CountdownTimer } from './CountdownTimer';
import { TeamCrest } from './TeamCrest';

import pitchBannerImg from '../assets/images/matchday_pitch_banner_1797964466108.jpg';

const FORMATIONS = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2', '5-3-2'];

interface TeamRegistrationPageProps {
  editingTeam: RegisteredTeam | null;
  existingTeams: RegisteredTeam[];
  ownerUsername: string;
  onBack: () => void;
  onComplete: (
    team: RegisteredTeam,
    isEdit: boolean
  ) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
}

export function TeamRegistrationPage({
  editingTeam,
  existingTeams,
  ownerUsername,
  onBack,
  onComplete,
}: TeamRegistrationPageProps) {
  const takenLogoIds = useMemo(() => {
    const set = new Set<string>();
    for (const t of existingTeams) {
      if (editingTeam && t.id === editingTeam.id) continue;
      if (t.logoId) set.add(t.logoId);
    }
    return set;
  }, [existingTeams, editingTeam]);

  const firstAvailableClub = useMemo(
    () => CLUB_LOGOS.find((c) => !takenLogoIds.has(c.id)) ?? CLUB_LOGOS[0],
    [takenLogoIds]
  );

  const [selectedCountry, setSelectedCountry] = useState<'All' | ClubCountry>('All');
  const [selectedLogoId, setSelectedLogoId] = useState<string>(
    editingTeam?.logoId && !takenLogoIds.has(editingTeam.logoId)
      ? editingTeam.logoId
      : firstAvailableClub.id
  );
  const [teamName, setTeamName] = useState(editingTeam?.teamName ?? '');
  const [managerName, setManagerName] = useState(editingTeam?.managerName ?? '');
  const [contact, setContact] = useState(editingTeam?.contact ?? '');
  const [captain, setCaptain] = useState(editingTeam?.captain ?? '');
  const [stadium, setStadium] = useState(editingTeam?.stadium ?? '');
  const [formation, setFormation] = useState(editingTeam?.formation ?? '4-3-3');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [bannerFailed, setBannerFailed] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (editingTeam) {
      setSelectedLogoId(editingTeam.logoId);
      setTeamName(editingTeam.teamName);
      setManagerName(editingTeam.managerName);
      setContact(editingTeam.contact);
      setCaptain(editingTeam.captain);
      setStadium(editingTeam.stadium);
      setFormation(editingTeam.formation);
    }
  }, [editingTeam]);

  const selectedClub =
    CLUB_LOGOS_BY_ID.get(selectedLogoId) ?? firstAvailableClub;

  const filteredLogos = useMemo(() => {
    if (selectedCountry === 'All') return CLUB_LOGOS;
    return CLUB_LOGOS.filter((c) => c.country === selectedCountry);
  }, [selectedCountry]);

  const availableCount = CLUB_LOGOS.filter((c) => !takenLogoIds.has(c.id)).length;

  const handleSelectClub = (clubId: string) => {
    if (takenLogoIds.has(clubId)) return;
    setSelectedLogoId(clubId);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedClub || takenLogoIds.has(selectedClub.id)) {
      setError('That club logo is already taken by another player. Choose a different logo.');
      return;
    }
    if (teamName.trim().length < 2) {
      setError('Please enter your team name (at least 2 characters).');
      return;
    }
    if (managerName.trim().length < 2) {
      setError('Please enter the manager or player name.');
      return;
    }
    if (contact.trim().length < 3) {
      setError('Please enter an email, phone, or handle so organizers can reach you.');
      return;
    }
    if (stadium.trim().length < 2) {
      setError('Please enter a home stadium name.');
      return;
    }

    setError('');
    const passNum =
      editingTeam?.passNumber ??
      `EDL-2026-${selectedClub.code}-${String(Math.floor(100 + Math.random() * 900))}`;

    const registration: RegisteredTeam = {
      id: editingTeam?.id ?? `reg-${Date.now()}`,
      passNumber: passNum,
      ownerUsername: editingTeam?.ownerUsername || ownerUsername || 'league_admin',
      logoId: selectedClub.id,
      logoShape: selectedClub.shape,
      teamName: teamName.trim(),
      shortName: teamName.trim().slice(0, 14),
      code: selectedClub.code,
      managerName: managerName.trim(),
      contact: contact.trim(),
      captain: captain.trim() || managerName.trim(),
      stadium: stadium.trim(),
      formation,
      primaryColor: selectedClub.primaryColor,
      secondaryColor: selectedClub.secondaryColor,
      accentColor: selectedClub.accentColor,
      crestPattern: selectedClub.crestPattern,
      registeredAt: editingTeam?.registeredAt ?? new Date().toISOString(),
    };

    setSaving(true);
    try {
      const result = await onComplete(registration, Boolean(editingTeam));
      if (result && !result.ok) {
        setError(result.error ?? 'Could not save your team registration. Please try again.');
      }
    } catch {
      setError('Could not reach the league database. Please check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const inputBase =
    'w-full rounded-lg border border-[var(--color-line-strong)] bg-[var(--color-surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--color-navy)] placeholder:text-[var(--color-ink-subtle)] transition-colors focus:border-[var(--color-accent)] focus:bg-white focus:outline-none';

  return (
    <section className="relative mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-ink-muted)] transition-colors hover:text-[var(--color-navy)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back</span>
      </button>

      {/* Architectural Stadium Header Banner */}
      <div className="relative mt-5 overflow-hidden rounded-2xl bg-[var(--color-navy)] p-6 sm:p-8 text-white shadow-md">
        {!bannerFailed ? (
          <img
            src={pitchBannerImg}
            alt="Sunlit stadium pitch with striped green turf"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-40"
          />
        ) : (
          <div aria-hidden="true" className="studio-hero-panel absolute inset-0" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B1324]/92 via-[#0B1324]/78 to-[#0B1324]/60"
        />

        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="font-mono-num text-xs font-semibold uppercase tracking-wider text-blue-300">
              Season 2026 · Team Registration · {availableCount}/{CLUB_LOGOS.length} Logos Open
            </p>
            <h1 className="font-display mt-1.5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              {editingTeam ? 'Update Your Team' : 'Register Your Team'}
            </h1>
            <p className="mt-2 max-w-xl text-sm text-slate-200">
              Pick an exclusive club crest from top European clubs. Once a player claims a logo, it
              is locked so no two teams share the same crest.
            </p>
          </div>
          <div className="hidden lg:block w-[360px]">
            <CountdownTimer size="md" tone="dark" />
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Live Club Pass Preview — Signature Deep Navy Membership Card */}
        <div className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="studio-hero-panel overflow-hidden rounded-2xl border border-slate-800 p-6 sm:p-7 text-white shadow-xl">
            <div className="flex items-center justify-between border-b border-white/15 pb-3.5 text-xs">
              <span className="font-bold uppercase tracking-wider text-blue-300">
                Official Club Pass
              </span>
              <span className="font-mono-num text-slate-300">DEC 20</span>
            </div>

            <div className="my-7 flex flex-col items-center text-center">
              <TeamCrest
                team={{
                  id: 'preview-crest',
                  code: selectedClub.code,
                  primaryColor: selectedClub.primaryColor,
                  secondaryColor: selectedClub.secondaryColor,
                  accentColor: selectedClub.accentColor,
                  crestPattern: selectedClub.crestPattern,
                  logoShape: selectedClub.shape,
                }}
                size="xl"
              />
              <h2 className="font-display mt-4 text-3xl font-extrabold tracking-tight text-white">
                {teamName.trim() || 'Your Club Name'}
              </h2>
              <p className="mt-1 text-xs font-semibold text-blue-300">
                {selectedClub.clubName} Crest · {selectedClub.country}
              </p>
              <p className="mt-1 text-sm text-slate-300">
                {managerName.trim() ? `Managed by ${managerName.trim()}` : 'Manager Name'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-white/15 pt-4 text-xs">
              <div>
                <span className="block text-slate-400">Home Ground</span>
                <span className="mt-0.5 block font-semibold text-white truncate">
                  {stadium.trim() || 'TBD Arena'}
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Formation</span>
                <span className="mt-0.5 block font-mono-num font-bold text-white">
                  {formation}
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Captain</span>
                <span className="mt-0.5 block font-semibold text-white truncate">
                  {captain.trim() || managerName.trim() || 'Unassigned'}
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Club Code</span>
                <span className="mt-0.5 block font-mono-num font-bold text-blue-300">
                  {selectedClub.code}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Form + 24 Exclusive Club Logos Grid */}
        <form
          onSubmit={handleSubmit}
          className="studio-card space-y-7 rounded-2xl p-6 sm:p-8 lg:col-span-8"
        >
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-[var(--color-live-soft)] px-4 py-3 text-sm font-medium text-[var(--color-live)]"
            >
              {error}
            </div>
          )}

          {/* Exclusive Logo Picker */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-extrabold text-[var(--color-navy)]">
                  Choose Your Exclusive Club Logo *
                </h3>
                <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                  24 top clubs · No two players can pick the same logo
                </p>
              </div>
            </div>

            <div className="mt-3.5 flex flex-wrap gap-1.5">
              {CLUB_COUNTRIES.map((country) => (
                <button
                  key={country}
                  type="button"
                  onClick={() => setSelectedCountry(country)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedCountry === country
                      ? 'border-[var(--color-navy)] bg-[var(--color-navy)] text-white'
                      : 'border-[var(--color-line)] bg-[var(--color-surface-elevated)] text-[var(--color-ink-muted)] hover:border-[var(--color-line-strong)] hover:text-[var(--color-navy)]'
                  }`}
                >
                  {country}
                </button>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 landscape:grid-cols-4 md:grid-cols-4">
              {filteredLogos.map((club) => {
                const isTaken = takenLogoIds.has(club.id);
                const isSelected = selectedLogoId === club.id && !isTaken;

                return (
                  <button
                    key={club.id}
                    type="button"
                    disabled={isTaken}
                    onClick={() => handleSelectClub(club.id)}
                    aria-pressed={isSelected}
                    className={`relative flex flex-col items-center rounded-xl border p-3.5 text-center transition-all ${
                      isTaken
                        ? 'cursor-not-allowed border-[var(--color-line)] bg-[var(--color-canvas)] opacity-45'
                        : isSelected
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] ring-1 ring-[var(--color-accent)] shadow-sm'
                          : 'border-[var(--color-line)] bg-[var(--color-surface-elevated)] hover:border-[var(--color-accent-line)] hover:bg-white'
                    }`}
                  >
                    {isTaken && (
                      <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 text-[10px] font-bold text-[var(--color-live)]">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>Taken</span>
                      </span>
                    )}
                    {isSelected && (
                      <span className="absolute top-1.5 right-1.5 text-[var(--color-accent)]">
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </span>
                    )}

                    <TeamCrest
                      team={{
                        id: `opt-${club.id}`,
                        code: club.code,
                        primaryColor: club.primaryColor,
                        secondaryColor: club.secondaryColor,
                        accentColor: club.accentColor,
                        crestPattern: club.crestPattern,
                        logoShape: club.shape,
                      }}
                      size="md"
                    />
                    <span className="mt-2.5 w-full truncate text-xs font-bold text-[var(--color-navy)]">
                      {club.clubName}
                    </span>
                    <span className="text-[11px] text-[var(--color-ink-subtle)]">
                      {club.country}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 border-t border-[var(--color-line)] pt-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="team-name"
                  className="mb-1.5 block text-xs font-semibold text-[var(--color-navy)]"
                >
                  Team / Club Name *
                </label>
                <input
                  id="team-name"
                  type="text"
                  required
                  maxLength={40}
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder={`e.g. ${selectedClub.clubName}`}
                  className={inputBase}
                />
              </div>

              <div>
                <label
                  htmlFor="manager-name"
                  className="mb-1.5 block text-xs font-semibold text-[var(--color-navy)]"
                >
                  Manager / Player Name *
                </label>
                <input
                  id="manager-name"
                  type="text"
                  required
                  maxLength={40}
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  placeholder="Your name or gamer tag"
                  className={inputBase}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-info"
                  className="mb-1.5 block text-xs font-semibold text-[var(--color-navy)]"
                >
                  Email / WhatsApp / Handle *
                </label>
                <input
                  id="contact-info"
                  type="text"
                  required
                  maxLength={60}
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="name@email.com or @handle"
                  className={inputBase}
                />
              </div>

              <div>
                <label
                  htmlFor="home-stadium"
                  className="mb-1.5 block text-xs font-semibold text-[var(--color-navy)]"
                >
                  Home Stadium *
                </label>
                <input
                  id="home-stadium"
                  type="text"
                  required
                  maxLength={45}
                  value={stadium}
                  onChange={(e) => setStadium(e.target.value)}
                  placeholder="e.g. Stamford Bridge"
                  className={inputBase}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="captain-name"
                  className="mb-1.5 block text-xs font-semibold text-[var(--color-navy)]"
                >
                  Team Captain (Optional)
                </label>
                <input
                  id="captain-name"
                  type="text"
                  maxLength={40}
                  value={captain}
                  onChange={(e) => setCaptain(e.target.value)}
                  placeholder="Star player or captain"
                  className={inputBase}
                />
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-[var(--color-navy)]">
                  Preferred Formation
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {FORMATIONS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFormation(f)}
                      className={`rounded-lg border px-3 py-2 font-mono-num text-xs font-semibold transition-colors whitespace-nowrap ${
                        formation === f
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white'
                          : 'border-[var(--color-line-strong)] bg-[var(--color-surface-elevated)] text-[var(--color-ink-muted)] hover:text-[var(--color-navy)]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--color-line)] pt-5">
            <p className="text-xs text-[var(--color-ink-muted)]">
              Your selected logo is locked to your team once saved.
            </p>
            <button
              type="submit"
              disabled={saving || (availableCount === 0 && !editingTeam)}
              className="group inline-flex items-center gap-2 rounded-lg bg-[var(--color-accent)] px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[var(--color-accent-hover)] disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Saving to League...</span>
                </>
              ) : (
                <>
                  <span>{editingTeam ? 'Save Team Changes' : 'Complete Registration'}</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
