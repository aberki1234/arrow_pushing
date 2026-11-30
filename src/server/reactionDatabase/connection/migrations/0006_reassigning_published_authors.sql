-- Account deletion (docs/SPEC.md §6, "Account deletion"): a deleted user's published versions
-- stay, given to the site owner's account (reactionDatabase/users/accountDeletion.ts). A published
-- version is still immutable, except that its author_user_id alone may change: every other
-- column, the reaction document and updated_at included, must stay as it was. The credits inside
-- the published document are therefore never touched.
CREATE OR REPLACE FUNCTION arrowpush.refuse_change_to_published_version() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.submission_status = 'published' THEN
    IF TG_OP = 'UPDATE'
       AND (to_jsonb(NEW) - 'author_user_id') = (to_jsonb(OLD) - 'author_user_id') THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'version % of reaction % is published and cannot change',
      OLD.reaction_version, OLD.reaction_id;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END
$$;
