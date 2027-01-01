-- Optional checks for a disposable or staging Supabase database, as the migration owner.
-- No existing article, profile or product is modified. All fixtures roll back.
begin;
do $$
declare
  topic uuid := gen_random_uuid();
  item_id uuid;
  photo_key text := 'barakah_journal/' || gen_random_uuid()::text;
  photo_url text := 'https://res.cloudinary.com/test/image/upload/v1/' || photo_key || '.webp';
  token text := 'journal-test-' || gen_random_uuid()::text;
  entry jsonb;
  original_time timestamptz;
begin
  if has_function_privilege('anon', 'public.journal_write(jsonb)', 'execute')
     or has_function_privilege('authenticated','public.journal_save_post(jsonb)','execute')
     or has_table_privilege('anon','public.journal_cards','select')
     or has_table_privilege('authenticated','public.journal_comments','select')
     or not has_function_privilege('service_role','public.journal_list(jsonb)','execute') then
    raise exception 'Review journal grants';
  end if;
  begin
    insert into public.journal_media(url,object_key,width,height)
      values('data:image/webp;base64,AAAA',photo_key,600,450);
    raise exception 'Unexpected embedded photo accepted';
  exception when check_violation then null;
  end;
  insert into public.journal_media(url,object_key,width,height) values(photo_url,photo_key,600,450);
  insert into public.journal_categories(id,name,slug) values (topic,token,token);
  entry := jsonb_build_object('slug',token,'title',token,'category_id',topic,'author','Editor',
    'kind','blog','excerpt','Test article','minutes',1,'cover_url',photo_url,'cover_alt','Test cover','cover_caption','',
    'cover_focus','center','seo_title','','seo_description','','featured',false,'comments_enabled',true,
    'body','{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Sample"}]}]}'::jsonb,
    'tag_ids','[]'::jsonb,'media_urls',jsonb_build_array(photo_url),'status','draft');
  item_id := public.journal_save_post(entry);
  if not exists (select 1 from public.journal_post_media pm join public.journal_media m on m.id=pm.media_id
                 where pm.post_id=item_id and m.url=photo_url) then
    raise exception 'Cover reference missing';
  end if;
  if public.journal_post(jsonb_build_object('slug',token)) is not null then
    raise exception 'Draft visible';
  end if;
  entry := entry || jsonb_build_object('id',item_id,'version',1,'status','scheduled','publish_at',now()+interval '1 day');
  perform public.journal_save_post(entry);
  if (public.journal_list(jsonb_build_object('q',token,'page',1,'limit',9))->>'total')::int <> 0 then
    raise exception 'Scheduled article visible too soon';
  end if;
  begin
    perform public.journal_save_post(entry);
    raise exception 'Stale edit accepted';
  exception when sqlstate 'P0409' then null;
  end;
  update public.journal_posts set publish_at=now()-interval '1 hour' where id=item_id returning publish_at into original_time;
  if public.journal_post(jsonb_build_object('slug',token))->>'status' is distinct from 'published' then
    raise exception 'Due article absent';
  end if;
  perform public.journal_save_post(entry || jsonb_build_object('status','published','version',2));
  if (select publish_at from public.journal_posts where id=item_id) is distinct from original_time then
    raise exception 'Editing changed the original publication time';
  end if;
  insert into public.journal_comments(post_id,name,message,status)
    values(item_id,'Reader','One','approved'),(item_id,'Reader','Two','pending'),(item_id,'Reader','Three','rejected');
  if (public.journal_comments(jsonb_build_object('slug',token,'page',1,'limit',10))->>'total')::int <> 1 then
    raise exception 'Incorrect public comment count';
  end if;
  delete from public.journal_posts where id=item_id;
  if exists (select from public.journal_comments where post_id=item_id) then
    raise exception 'Dependent comments remain';
  end if;
end $$;
rollback;
