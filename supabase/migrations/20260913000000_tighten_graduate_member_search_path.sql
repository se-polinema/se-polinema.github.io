-- se.graduate_member() was created with search_path = se, public, inconsistent
-- with every other SECURITY DEFINER function in this schema (search_path = se
-- only). The function body only references se.members, so this is a hygiene
-- fix, not a behavior change.
ALTER FUNCTION se.graduate_member(int) SET search_path = se;
