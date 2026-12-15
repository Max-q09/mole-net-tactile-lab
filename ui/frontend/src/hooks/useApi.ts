import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type {
  ConfusionResponse,
  FinalComparisonResponse,
  HealthResponse,
  LayoutsResponse,
  MetaResponse,
  PruningCurveResponse,
  PruningEvalResponse,
  SpeedResponse,
  SummaryResponse,
} from '../lib/types';

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => api<HealthResponse>('/health'),
    refetchInterval: 10000,
    retry: 1,
  });
}

export function useMeta() {
  return useQuery({
    queryKey: ['meta'],
    queryFn: () => api<MetaResponse>('/meta'),
    staleTime: Infinity,
    retry: 1,
  });
}

export function useLayouts() {
  return useQuery({
    queryKey: ['layouts'],
    queryFn: () => api<LayoutsResponse>('/layouts'),
    staleTime: Infinity,
    retry: 1,
  });
}

export function useSummary() {
  return useQuery({
    queryKey: ['results', 'summary'],
    queryFn: () => api<SummaryResponse>('/results/summary'),
    staleTime: Infinity,
    retry: 1,
  });
}

export function useFinal() {
  return useQuery({
    queryKey: ['results', 'final'],
    queryFn: () => api<FinalComparisonResponse>('/results/final'),
    staleTime: Infinity,
    retry: 1,
  });
}

export function useConfusion(layout: 'uniform' | 'mole') {
  return useQuery({
    queryKey: ['results', 'confusion', layout],
    queryFn: () => api<ConfusionResponse>(`/results/confusion/${layout}`),
    staleTime: Infinity,
    retry: 1,
  });
}

export function useSpeed() {
  return useQuery({
    queryKey: ['results', 'speed'],
    queryFn: () => api<SpeedResponse>('/results/speed'),
    staleTime: Infinity,
    retry: 1,
  });
}

export function usePruningCurve() {
  return useQuery({
    queryKey: ['pruning', 'curve'],
    queryFn: () => api<PruningCurveResponse>('/pruning/curve'),
    staleTime: Infinity,
    retry: 1,
  });
}

export function usePruningEval(n: number | null) {
  return useQuery({
    queryKey: ['pruning', 'eval', n],
    queryFn: () => api<PruningEvalResponse>(`/pruning/eval?n=${n}`),
    enabled: n !== null,
    staleTime: Infinity,
    placeholderData: keepPreviousData,
    retry: 1,
  });
}
