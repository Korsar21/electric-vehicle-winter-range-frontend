import axios from 'axios';
import { Api } from './generated/Api';
import { isMockMode, publicAsset } from '../config/runtime';
export const electricCarLoadsApi = new Api({ baseURL: '/api', timeout: 8000 });
export const authApi = axios.create({ baseURL: '/api', timeout: 8000 });
let activeToken: string | null = null;
authApi.interceptors.request.use(config => {
    if (isMockMode) throw new Error('Вход доступен в версии приложения с сервером');
    return config;
});
export function setApiToken(token: string | null) { activeToken = token; }
electricCarLoadsApi.instance.interceptors.request.use(config => {
    if (isMockMode) throw new Error('Изменение данных доступно в версии приложения с сервером');
    if (activeToken)
        config.headers.Authorization = `Bearer ${activeToken}`;
    return config;
});
export function mediaUrl(value: string | null | undefined, fallback: string) {
    if (!value)
        return publicAsset(fallback);
    if (/^\/(?:default\.(?:jpg|mp4)|icons\/)/.test(value)) return publicAsset(value);
    if (value.startsWith('/static/'))
        return '/api-static/' + value.slice('/static/'.length);
    if (value.startsWith('http://localhost:9000/'))
        return '/s3/' + value.slice('http://localhost:9000/'.length);
    if (value.startsWith('http://localhost:8080/static/'))
        return value.replace('http://localhost:8080/static/', '/api-static/');
    return value;
}
export function errorMessage(error: unknown): string {
    return axios.isAxiosError(error) ? error.response?.data?.message || (error.response ? `Ошибка сервера: ${error.response.status}` : 'Сервер недоступен') : error instanceof Error ? error.message : 'Не удалось выполнить операцию';
}
