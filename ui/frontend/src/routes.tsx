import React, { Suspense, lazy } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { Skeleton } from './components/Skeleton';

const Overview = lazy(() => import('./pages/Overview'));
const BioInspiration = lazy(() => import('./pages/BioInspiration'));
const Nose = lazy(() => import('./pages/Nose'));
const Lab = lazy(() => import('./pages/Lab'));
const Pruning = lazy(() => import('./pages/Pruning'));
const Results = lazy(() => import('./pages/Results'));
const Method = lazy(() => import('./pages/Method'));

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function NotFound() {
  return (
    <div className="space-y-4 py-12">
      <h1 className="text-2xl font-semibold text-text">Page not found</h1>
      <p className="text-text-muted">The requested route does not exist.</p>
      <Link to="/" className="text-accent hover:underline inline-flex items-center min-h-[40px]">
        Return to Overview
      </Link>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/" element={<Overview />} />
        <Route path="/bio-inspiration" element={<BioInspiration />} />
        <Route path="/nose" element={<Nose />} />
        <Route path="/lab" element={<Lab />} />
        <Route path="/pruning" element={<Pruning />} />
        <Route path="/results" element={<Results />} />
        <Route path="/method" element={<Method />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
