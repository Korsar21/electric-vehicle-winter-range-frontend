import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { authSlice, filtersSlice, loadsSlice } from '../entities/electric-car-load/model/state';
const filterKey = 'ev-winter:filters:v1';
function savedFilters() {
    const empty = filtersSlice.getInitialState();
    try {
        const saved = JSON.parse(localStorage.getItem(filterKey) || 'null');
        if (saved && ['search', 'category', 'maxPower'].every(key => typeof saved[key] === 'string')) return {
            search: saved.search as string,
            category: saved.category as string,
            maxPower: saved.maxPower as string,
        };
    } catch { /* Storage can be unavailable in private mode. */ }
    return empty;
}
export const store = configureStore({
    reducer: { auth: authSlice.reducer, filters: filtersSlice.reducer, electricCarLoads: loadsSlice.reducer },
    preloadedState: {
        auth: authSlice.getInitialState(),
        filters: savedFilters(),
        electricCarLoads: loadsSlice.getInitialState(),
    },
});
let lastFilters = JSON.stringify(store.getState().filters);
store.subscribe(() => {
    const filters = store.getState().filters;
    const serialized = JSON.stringify(filters);
    if (serialized === lastFilters) return;
    lastFilters = serialized;
    try {
        if (filters.search || filters.category || filters.maxPower) localStorage.setItem(filterKey, serialized);
        else localStorage.removeItem(filterKey);
    } catch { /* Redux remains usable when persistent storage is unavailable. */ }
});
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
