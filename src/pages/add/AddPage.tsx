import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Alert, Button, Container, Form } from 'react-bootstrap';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/store';
import {
    createElectricCarLoadDraft,
    deleteElectricCarLoad,
    getElectricCarLoadDraft,
    publishElectricCarLoad,
    type Load,
} from '../../entities/electric-car-load/model/state';
import { mediaUrl } from '../../shared/api/client';
import LoadStatus from '../../widgets/load-card/LoadStatus';
import './AddPage.css';

type SelectedMedia = { file: File; url: string };

function requestError(error: unknown) {
    return typeof error === 'string' ? error : error instanceof Error ? error.message : 'Не удалось выполнить операцию';
}

function CreateDraftForm() {
    const dispatch = useAppDispatch();
    const busy = useAppSelector(s => s.electricCarLoads.pending > 0);
    const [name, setName] = useState('');
    const [image, setImage] = useState<SelectedMedia>();
    const [video, setVideo] = useState<SelectedMedia>();
    const [error, setError] = useState('');
    const submitting = useRef(false);

    // Revoke the previous selection on replacement and both URLs when this step unmounts.
    useEffect(() => () => { if (image) URL.revokeObjectURL(image.url); }, [image]);
    useEffect(() => () => { if (video) URL.revokeObjectURL(video.url); }, [video]);

    function selectMedia(event: ChangeEvent<HTMLInputElement>, kind: 'image' | 'video') {
        if (busy || submitting.current) return;
        const file = event.currentTarget.files?.[0];
        const selected = file ? { file, url: URL.createObjectURL(file) } : undefined;
        if (kind === 'image') setImage(selected);
        else setVideo(selected);
    }

    async function createDraft(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy || submitting.current) return;
        setError('');
        if (!image || !video) {
            setError('Выберите изображение и видео');
            return;
        }
        submitting.current = true;
        try {
            // Only POST here. Redux draft switches the page to the publication step.
            await dispatch(createElectricCarLoadDraft({ name, image: image.file, video: video.file })).unwrap();
        } catch (error) {
            setError(requestError(error));
        } finally {
            submitting.current = false;
        }
    }

    return (
        <section aria-labelledby="create-draft-title">
            <p className="add-step">Шаг 1 из 2</p>
            <h2 id="create-draft-title">Создание черновика</h2>
            <p className="text-secondary">Выберите название, изображение и видео. Изменять файлы можно до создания черновика.</p>
            {error && <Alert variant="danger">{error}</Alert>}
            <Form onSubmit={createDraft}>
                <fieldset disabled={busy}>
                    <Form.Group className="mb-3" controlId="load-name">
                        <Form.Label>Название</Form.Label>
                        <Form.Control value={name} required onChange={event => setName(event.target.value)} />
                    </Form.Group>
                    <Form.Group className="mb-3" controlId="image">
                        <Form.Label>Изображение</Form.Label>
                        <Form.Control type="file" accept="image/*" required onChange={event => selectMedia(event as ChangeEvent<HTMLInputElement>, 'image')} />
                        {image ? <img className="add-image-preview" src={image.url} alt="Предпросмотр выбранного изображения" />
                            : <div className="add-preview-empty">Предпросмотр изображения</div>}
                    </Form.Group>
                    <Form.Group className="mb-3" controlId="video">
                        <Form.Label>Видео</Form.Label>
                        <Form.Control type="file" accept="video/*" required onChange={event => selectMedia(event as ChangeEvent<HTMLInputElement>, 'video')} />
                        {video ? <video className="add-video-preview" src={video.url} controls playsInline preload="metadata" aria-label="Предпросмотр выбранного видео" />
                            : <div className="add-preview-empty">Предпросмотр видео</div>}
                    </Form.Group>
                    <Button className="w-100" type="submit">{busy ? 'Создание черновика…' : 'Далее'}</Button>
                </fieldset>
            </Form>
        </section>
    );
}

function PublishDraftForm({ draft }: { draft: Load }) {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const busy = useAppSelector(s => s.electricCarLoads.pending > 0);
    const submitting = useRef(false);
    const [error, setError] = useState('');
    const [fields, setFields] = useState({
        description: draft.description || '',
        category: draft.category || 'Отопление',
        power_draw_w: draft.power_draw_w ?? 100,
        priority: draft.priority || 'Средний',
    });
    const categories = Array.from(new Set(['Отопление', 'Обзорность', 'Терморегулирование батареи', 'Другое', fields.category]));

    async function publish(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy || submitting.current) return;
        submitting.current = true;
        setError('');
        try {
            // Only PUT here: media and name already belong to this server draft.
            await dispatch(publishElectricCarLoad({ id: draft.id, ...fields })).unwrap();
            navigate('/tile');
        } catch (error) {
            setError(requestError(error));
        } finally {
            submitting.current = false;
        }
    }

    async function deleteDraft() {
        if (busy || submitting.current) return;
        submitting.current = true;
        setError('');
        try {
            await dispatch(deleteElectricCarLoad(draft.id)).unwrap();
        } catch (error) {
            setError(requestError(error));
        } finally {
            submitting.current = false;
        }
    }

    return (
        <section aria-labelledby="publish-draft-title">
            <p className="add-step">Шаг 2 из 2</p>
            <h2 id="publish-draft-title">Публикация черновика</h2>
            <h3 className="add-draft-name">{draft.name}</h3>
            <p className="text-secondary">Название и медиафайлы уже сохранены. Чтобы выбрать другие, удалите черновик и создайте новый.</p>
            <div className="add-saved-media">
                <figure>
                    <img src={mediaUrl(draft.image_url, '/default.jpg')} alt={`Загруженное изображение: ${draft.name}`} />
                    <figcaption>Загруженное изображение</figcaption>
                </figure>
                <figure>
                    <video src={mediaUrl(draft.video_url, '/default.mp4')} controls playsInline preload="metadata" aria-label={`Загруженное видео: ${draft.name}`} />
                    <figcaption>Загруженное видео</figcaption>
                </figure>
            </div>
            {error && <Alert variant="danger">{error}</Alert>}
            <Form onSubmit={publish}>
                <fieldset disabled={busy}>
                    <Form.Group className="mb-3" controlId="description">
                        <Form.Label>Описание</Form.Label>
                        <Form.Control as="textarea" rows={4} value={fields.description} required onChange={event => setFields({ ...fields, description: event.target.value })} />
                    </Form.Group>
                    <Form.Group className="mb-3" controlId="category">
                        <Form.Label>Категория</Form.Label>
                        <Form.Select value={fields.category} onChange={event => setFields({ ...fields, category: event.target.value })}>
                            {categories.map(category => <option key={category}>{category}</option>)}
                        </Form.Select>
                    </Form.Group>
                    <Form.Group className="mb-3" controlId="power">
                        <Form.Label>Мощность, Вт</Form.Label>
                        <Form.Control type="number" min="0" max="10000" required value={fields.power_draw_w} onChange={event => setFields({ ...fields, power_draw_w: Number(event.target.value) })} />
                    </Form.Group>
                    <Form.Group className="mb-3" controlId="priority">
                        <Form.Label>Приоритет</Form.Label>
                        <Form.Select value={fields.priority} onChange={event => setFields({ ...fields, priority: event.target.value as Load['priority'] })}>
                            {['Низкий', 'Средний', 'Высокий'].map(priority => <option key={priority}>{priority}</option>)}
                        </Form.Select>
                    </Form.Group>
                    <div className="d-grid gap-2">
                        <Button type="submit">Опубликовать</Button>
                        <Button type="button" variant="outline-danger" onClick={deleteDraft}>Удалить черновик</Button>
                    </div>
                </fieldset>
            </Form>
        </section>
    );
}

export default function AddPage() {
    const dispatch = useAppDispatch();
    const authenticated = useAppSelector(s => s.auth.isAuthenticated);
    const { draft, pending } = useAppSelector(s => s.electricCarLoads);
    const [draftStatus, setDraftStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
    const [attempt, setAttempt] = useState(0);

    useEffect(() => { document.title = 'Добавление электрической нагрузки'; }, []);
    useEffect(() => {
        if (!authenticated) return;
        let active = true;
        dispatch(getElectricCarLoadDraft()).then(action => {
            if (active) setDraftStatus(getElectricCarLoadDraft.fulfilled.match(action) ? 'ready' : 'failed');
        });
        return () => { active = false; };
    }, [dispatch, authenticated, attempt]);

    if (!authenticated) return <Navigate to="/auth" replace />;

    return (
        <Container className="page-container add-page py-4">
            <h1>Добавление электрической нагрузки</h1>
            <LoadStatus />
            {draftStatus === 'loading' && <p role="status">Проверка сохранённого черновика…</p>}
            {draftStatus === 'failed' && <Button type="button" disabled={pending > 0} onClick={() => {
                setDraftStatus('loading');
                setAttempt(value => value + 1);
            }}>Повторить загрузку черновика</Button>}
            {draftStatus === 'ready' && (draft ? <PublishDraftForm key={draft.id} draft={draft} /> : <CreateDraftForm />)}
        </Container>
    );
}
