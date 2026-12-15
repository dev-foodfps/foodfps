# supabase/functions rules
- Admin AI tool arguments are model output: check every table, column, filter operator and database function against admin-ai/toolGuards.ts before the privileged client runs, and never log tool arguments or results, because they can hold player data.
- Food Media moderation forwards only embedded pictures or public https image links to the model (moderationImageUrl in _shared/postModeration.ts); anything else stays pending so the model is never pointed at an arbitrary address.
