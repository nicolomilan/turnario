-- Ritmo sonno-veglia per persona: quanto pesano i cambi di orario ('low' | 'normal' | 'high'), dal dipendente o dalla direzione.
alter table public.pref_profiles add column if not exists rhythm text check (rhythm in ('low', 'normal', 'high'));
