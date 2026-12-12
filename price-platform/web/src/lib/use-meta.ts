'use client';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export interface Meta { regions: Array<{ code: string; name: string }>; units: Record<string, string> }

export const useMeta = () => useQuery({ queryKey: ['meta'], queryFn: () => api<Meta>('/meta'), staleTime: Infinity });
