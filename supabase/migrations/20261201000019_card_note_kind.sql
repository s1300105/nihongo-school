-- A review card the teacher writes during or after a lesson (its own migration: a new enum value
-- can only be used once the transaction that adds it has committed).
alter type public.card_kind add value if not exists 'note';
