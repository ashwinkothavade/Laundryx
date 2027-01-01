import PropTypes from 'prop-types';
import { Center, Spinner } from '@chakra-ui/react';
import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuthStore from './Store/AuthStore';
import useOrderStore from './Store/OrderStore';
import { getMe } from '../utils/apis';

// Gate for the signed-in half of the app.
//
// Every route used to be public. The dashboard picked which panel to show
// from `userRole` in sessionStorage, which the user can edit, so a signed-out
// visitor reached a dashboard where every request then failed one by one.
// The API always refused them — this was never a privilege hole — but the
// page was broken rather than honest about why.
//
// sessionStorage is a cache of the last known session, not proof of one, so
// this confirms against /me before rendering. The cookie is httpOnly and
// cannot be read from JS; asking the server is the only real check.
// Set by a successful login. The login response already proved the session,
// so re-asking /me on the very next navigation is a pure extra round trip
// (the slow-feeling part of signing in on a serverless backend).
let verifiedAt = 0;
const FRESH_MS = 30 * 1000;
export const markSessionVerified = () => {
  verifiedAt = Date.now();
};

// The login cookie is shared by every tab of the browser, but the identity in
// the store is per tab (sessionStorage). Signing in as someone else in another
// tab replaces the cookie under this one, so this tab kept showing the old
// user's role and cart while every request ran as the new user: a launderer
// view backed by a student session, or the reverse. The server is the only
// source of truth, so this copies its answer over the whole identity, not
// just the role, and drops what belonged to the previous account.
export const adoptServerIdentity = (user) => {
  const auth = useAuthStore.getState();
  if (auth.userName && auth.userName !== user.username) {
    auth.clearUserNotifications();
    auth.setUnreadCount(0);
    // setUser keeps the old value for any field the new account leaves unset,
    // which would hand the previous user's hostel and phone to this one.
    auth.setUserHostel('');
    auth.setUserRoomNumber('');
    auth.setUserRollNumber('');
    auth.setUserPhone(0);
    auth.setUserEmail('');
    useOrderStore.getState().clearSchedule();
    useOrderStore.getState().clearItems();
  }
  auth.setUser(user);
  auth.addAuth();
};

function ProtectedRoute({ children, roles }) {
  const location = useLocation();
  const { isAuth, userRole, removeAuth } = useAuthStore((state) => ({
    isAuth: state.isAuth,
    userRole: state.userRole,
    removeAuth: state.removeAuth,
  }));

  // 'checking' until /me answers, so we never flash the login screen at
  // someone who is in fact signed in.
  const [status, setStatus] = useState(() => {
    if (!isAuth) return 'anonymous';
    return Date.now() - verifiedAt < FRESH_MS ? 'authenticated' : 'checking';
  });

  useEffect(() => {
    let cancelled = false;
    if (!isAuth) {
      setStatus('anonymous');
      return undefined;
    }
    if (Date.now() - verifiedAt < FRESH_MS) {
      setStatus('authenticated');
      return undefined;
    }
    getMe()
      .then((res) => {
        if (cancelled) return;
        adoptServerIdentity(res.data);
        verifiedAt = Date.now();
        setStatus('authenticated');
      })
      .catch(() => {
        if (cancelled) return;
        removeAuth();
        setStatus('anonymous');
      });
    return () => {
      cancelled = true;
    };
  }, [isAuth, removeAuth]);

  // Another tab may have signed in as someone else while this one sat in the
  // background; check again when the user comes back to it.
  useEffect(() => {
    if (!isAuth) return undefined;
    const recheck = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - verifiedAt < FRESH_MS) return;
      getMe()
        .then((res) => {
          adoptServerIdentity(res.data);
          verifiedAt = Date.now();
        })
        .catch(() => {
          // A 401 is handled by the axios interceptor; a network blip should
          // not sign anyone out.
        });
    };
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('focus', recheck);
    return () => {
      document.removeEventListener('visibilitychange', recheck);
      window.removeEventListener('focus', recheck);
    };
  }, [isAuth]);

  if (status === 'checking') {
    return (
      <Center h="100vh">
        <Spinner size="xl" thickness="3px" color="#584BAC" />
      </Center>
    );
  }

  if (status === 'anonymous') {
    // Remember where they were headed so login can return them there.
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (roles && roles.length && !roles.includes(userRole)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

ProtectedRoute.propTypes = {
  children: PropTypes.node.isRequired,
  roles: PropTypes.arrayOf(PropTypes.string),
};

ProtectedRoute.defaultProps = {
  roles: null,
};

export default ProtectedRoute;
