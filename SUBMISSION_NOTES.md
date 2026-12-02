# Text for the "Notes / Description" box (about 200 words)

I built Applog, a multi-user job and internship tracker using React (Vite), Express, PostgreSQL with Prisma and JWT authentication. Users register and log in, with passwords hashed using bcrypt and a JWT stored in an httpOnly cookie. Each user can create, view, edit and delete their applications, add notes to them, and search, filter by status, sort and paginate the list. The data model is User → Application → Note, both one-to-many, with a committed Prisma migration. Requests are validated with zod and field errors appear under the matching form inputs. A central error handler returns correct status codes without stack traces. The UI is responsive down to 360px with loading, empty and error states.

My main technical challenge was authorisation: users must never read or change someone else's data. I solved it by scoping every Prisma query with the logged-in user's id (including notes, via a relation filter) and returning 404 for anything not owned. Cookies across two hosts were the second challenge; I solved it with a Vercel rewrite that proxies /api to the Render backend so the cookie stays same-origin.

With more time I would add refresh tokens, rate limiting on login, automated tests, deadlines with reminders, and CSRF protection.

Setup: see README.md. Demo login: demo@example.com / Demo1234!
