# GeoData wiki

The members' wiki lives at https://wiki.cornellgeodata.com. It is [Outline](https://github.com/outline/outline) 1.14.1, running on Railway as its own project beside
the public site. This folder holds the roster sync and the reasons behind the setup.

This repository is public. Wiki pages, keys and private email addresses never go in it.

## Who gets in

1. "Require invites" is on in Outline. An email with no invite is refused, Cornell or not. "Allow users to send invites"
   and public sharing are off (Settings, Security). Outline ships with both on, and then any member can let in a Gmail
   address.
2. `sync-roster.mjs` invites everyone in `src/data/members.json` and puts them in a group called Roster.
3. Someone who leaves the roster is suspended. Their open tabs stop working and they cannot log back in.
4. Anyone else, such as an advisor, is invited by hand in Outline. The sync only removes people in the Roster group, so
   it leaves them alone.

A merge to `main` that adds a person to `members.json` gives that person the wiki. Review those changes with that in mind.

## First start

A new Outline shows a "Create workspace" form to anyone who opens the address, and whoever fills it in is the admin.
Claim it the moment it goes online, then turn on "Require invites" and turn off member invites and public sharing before
sharing the address. The claim form works before Google login is set up, and a later Google login with the same email
lands on the same admin account. Outline refuses to start with `GOOGLE_CLIENT_ID` set and no `GOOGLE_CLIENT_SECRET`.

This wiki was claimed and locked on December 23, 2026. Google login with the admin's Cornell account was tested on the live
wiki that day and landed on the same admin account.

## Address

`wiki` is a CNAME in Cloudflare that points at Railway, set to DNS only. Outline's `URL` variable and the return address
in the Google client must both match the address, so change all three together.

## Google login

The client is "GeoData Wiki" in the Google Cloud project `geodata-hub`, beside JupyterHub's client. The project is
limited to cornell.edu accounts. Its app name, "geodata lab", is shared by every client in it, so changing that name
changes JupyterHub's sign-in screen too. The client secret lives only in Railway, as `GOOGLE_CLIENT_SECRET`.

## Sync

```bash
WIKI_URL=... WIKI_API_KEY=... node wiki/sync-roster.mjs
```

It prints what it would do. Add `--apply` to do it. It stops without changing anything when the roster is empty, when
invites are not required, when members can send invites, or when it would remove more than 10 people (`--force` overrides that last one).

It never touches admins and never reinstates a suspended person. Do that by hand in Outline.

The API key needs only these scopes:

```
/api/auth.info /api/users.list /api/users.invite /api/users.suspend /api/groups.*
```

## Decisions

| Decision | Whose | Reason | Turned down |
| --- | --- | --- | --- |
| Outline | Orion | Editor, search, history and Google login already exist | Cloudflare Access: free tier stops at 50 people. A wiki built into the site: the editor and search would be ours to maintain |
| Google login, approved emails only | Orion | Members already have Cornell Google accounts | |
| Google client in `geodata-hub` | Claude | Already limited to Cornell accounts | The "Plato" project: its app name would be shared with the wiki |
| Separate Railway project | Claude | A wiki fault cannot take down the public site | Running it inside the site's server |
| Roster is the approved list | Claude | One list to keep, already reviewed | A second list of emails |
| Suspend, never delete | Claude | Pages keep their author, and it can be undone | Deleting accounts |
| Encryption keys made on the server's disk at first start | Claude | Nobody has to handle or paste them | Keys typed into Railway |

The keys live on the `outline-volume` disk in `keys/`. Losing that disk loses uploads and signs everyone out.

## Still missing

Backups. Railway only offers them on its Pro plan, so the wiki needs its own copy somewhere else before it holds
anything that matters.
