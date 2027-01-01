import NextAuth, { NextAuthConfig } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { loginSchema } from '@/lib/validations/auth';
import { ACCOUNTS_ENABLED } from '@/lib/features';
import { googleSignInDecision } from '@/trips/lib/admin';
import { passwordLoginAllowed } from '@/accounts/lib/policy';
import { checkWithLock } from '@/accounts/lib/login-lock';
import { sesionVigente } from '@/accounts/lib/sesion';
import { cacheKvText } from '@/cache/kv-binding';

/** Hash de relleno (nadie conoce su contraseña), mismo costo que los reales. */
const DUMMY_HASH = '$2b$10$GqY9fXgicQ2Gxbgnfe6ZIekRVmnnX9k3KRdJQerw/KHtku39Zo3KO';

export const authConfig: NextAuthConfig = {
  trustHost: true, // Trust the host (fixes UntrustedHost error in development)
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, request) {
        // Validate input
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;

        // Find user
        const user = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            email: true,
            name: true,
            password: true,
            role: true,
          },
        });

        // REQ-1592: la contraseña solo sirve para cuentas del equipo; los clientes entran con enlace o Google.
        // REQ-12267: un correo sin contraseña tarda lo mismo en rechazarse que uno del equipo.
        if (!user?.password) {
          await bcrypt.compare(password, DUMMY_HASH);
          return null;
        }
        if (!passwordLoginAllowed(user.role)) return null;

        // Verify password
        const isValid = await checkWithLock(email, cacheKvText(), () => bcrypt.compare(password, user.password!), request?.headers.get('cf-connecting-ip')); // REQ-11005, REQ-12267
        if (!isValid) return null;

        // Return user (without password)
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
    // REQ-1591: entrar con el enlace del correo (sin contraseña).
    Credentials({
      id: 'enlace',
      name: 'Enlace al correo',
      credentials: { email: {}, exp: {}, sig: {} },
      async authorize(credentials) {
        const email = String(credentials?.email ?? '');
        const exp = Number(credentials?.exp);
        const sig = String(credentials?.sig ?? '');
        if (!email || !sig || !Number.isFinite(exp)) return null;
        const { consumeLoginLink } = await import('@/accounts/login');
        const { loginDeps } = await import('@/accounts/deps');
        const user = await consumeLoginLink({ email, exp, sig }, await loginDeps());
        return user ? { id: user.id, email: user.email, name: user.name, role: user.role as 'CLIENT' | 'ADMIN' } : null;
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      // Handle OAuth sign-in (Google)
      if (account?.provider === 'google' && user.email) {
        try {
          // Check if user exists
          const existingUser = await prisma.user.findUnique({
            where: { email: user.email },
          });

          // REQ-1532: con cuentas de cliente apagadas, Google no crea cuentas nuevas.
          const decision = googleSignInDecision({ exists: !!existingUser, accountsEnabled: ACCOUNTS_ENABLED });
          if (decision === 'deny') return '/admin/entrar?error=sin-cuenta';

          if (!existingUser) {
            // Create new user for OAuth
            const userName = user.name || (profile as any)?.name || user.email?.split('@')[0] || null;
            const newUser = await prisma.user.create({
              data: {
                email: user.email,
                name: userName,
                password: '', // OAuth users don't have passwords
                role: 'CLIENT',
              },
            });
            user.id = newUser.id;
            user.role = newUser.role;
          } else {
            // Update user info if needed
            if (existingUser.name !== user.name && user.name) {
              await prisma.user.update({
                where: { id: existingUser.id },
                data: { name: user.name },
              });
            }
            user.id = existingUser.id;
            user.role = existingUser.role;
          }
        } catch (error) {
          console.error('Error during OAuth sign-in:', error);
          return false;
        }
      }
      return true;
    },
    async jwt({ token, user }) {
      // Add role and id to token on signin
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      // REQ-12489: cambiar la contraseña cierra las demás sesiones del equipo.
      return sesionVigente(token, !!user, async (id) => (await prisma.user.findUnique({ where: { id }, select: { password: true } }))?.password ?? null);
    },
    async session({ session, token }) {
      // Add role and id to session
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as 'CLIENT' | 'ADMIN';
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
    signOut: '/login',
    error: '/login',
  },
  session: {
    strategy: 'jwt',
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);

