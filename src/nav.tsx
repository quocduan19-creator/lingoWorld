import React, { createContext, useContext } from 'react';

export const ROUTES = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'languages', label: 'My Languages', icon: 'globe' },
  { id: 'vocabulary', label: 'Vocabulary', icon: 'book' },
  { id: 'grammar', label: 'Grammar', icon: 'pencil' },
  { id: 'listening', label: 'Listening', icon: 'headphones' },
  { id: 'speaking', label: 'Speaking', icon: 'mic' },
  { id: 'tutor', label: 'AI Tutor', icon: 'bot' },
  { id: 'quizzes', label: 'Quizzes', icon: 'trophy' },
  { id: 'statistics', label: 'Statistics', icon: 'chart' },
  { id: 'profile', label: 'Profile', icon: 'user' },
] as const;
export type RouteId = (typeof ROUTES)[number]['id'];

export interface NavApi {
  route: RouteId;
  go: (r: RouteId) => void;
  // Opens a full-screen activity. The render function receives a close callback.
  openAct: (render: (close: () => void) => React.ReactNode) => void;
}
export const NavCtx = createContext<NavApi>(null as unknown as NavApi);
export const useNav = () => useContext(NavCtx);
