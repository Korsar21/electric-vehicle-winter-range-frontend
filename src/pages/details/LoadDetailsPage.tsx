import { useEffect } from 'react';
import { Container } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { getElectricCarLoadFeed } from '../../entities/electric-car-load/model/state';
import LoadCard from '../../widgets/load-card/LoadCard';
import LoadStatus from '../../widgets/load-card/LoadStatus';

export default function LoadDetailsPage() {
    const { id: parameter } = useParams();
    const id = Number(parameter);
    const dispatch = useAppDispatch();
    const authenticated = useAppSelector(state => state.auth.isAuthenticated);
    const { feed, pending } = useAppSelector(state => state.electricCarLoads);
    const valid = Number.isSafeInteger(id) && id > 0;
    const load = valid && feed?.id === id ? feed : null;

    useEffect(() => {
        document.title = 'Подробнее об электрической нагрузке';
        if (valid) dispatch(getElectricCarLoadFeed({ id }));
    }, [dispatch, id, valid, authenticated]);

    return <Container className="page-container py-4">
        <Link to="/tile" className="btn btn-outline-secondary mb-3">← Назад к списку</Link>
        <h1>Подробнее</h1>
        <LoadStatus />
        {load ? <LoadCard load={load} /> : !pending && <p>Электрическая нагрузка не найдена.</p>}
    </Container>;
}
