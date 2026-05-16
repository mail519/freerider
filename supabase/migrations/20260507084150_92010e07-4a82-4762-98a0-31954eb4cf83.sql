
drop policy if exists "training insert any auth" on public.training_data;
create policy "training insert auth"
  on public.training_data for insert
  to authenticated
  with check (auth.uid() is not null);

revoke all on function public.handle_new_user() from public, anon, authenticated;
