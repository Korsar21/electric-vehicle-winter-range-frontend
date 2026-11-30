import { Alert, Spinner } from 'react-bootstrap';
import { useAppSelector } from '../../app/store';
import { isMockMode } from '../../shared/config/runtime';
export default function LoadStatus() {
    const { pending, error, mock } = useAppSelector(s => s.electricCarLoads);
    return <div aria-live="polite">
        {pending > 0 && <p role="status"><Spinner as="span" size="sm" /> Загрузка…</p>}
        {error && <Alert variant="danger">{error}</Alert>}
        {mock && <Alert variant="info">{isMockMode ? 'Демонстрационная версия: нагрузки доступны без подключения к серверу.' : 'Сервер недоступен. Просмотр демонстрационных электрических нагрузок.'}</Alert>}
    </div>;
}
