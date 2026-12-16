import { isPlatformServer } from '@angular/common';
import {
  Injectable,
  PLATFORM_ID,
  PendingTasks,
  TransferState,
  computed,
  inject,
  makeStateKey,
  signal
} from '@angular/core';
import { Router } from '@angular/router';
import { toHTML } from '@portabletext/to-html';
import { createClient, type SanityClient } from '@sanity/client';
import imageUrlBuilder from '@sanity/image-url';
import { environment } from '../../../environments/environment';
import { Post } from '../../features/blog/models/post.model';
import { PostCategory } from '../../features/blog/models/category.model';
import { PostCategoryType } from '../../features/blog/models/blog-filter.model';
import { Review } from '../../features/reviews/interfaces/review.interface';
import { BodyContent, SanityImage } from '../models/sanity.models';

/** Fila cruda de GROQ de la proyección de reseñas (loadReviews). */
interface RawReview {
  name?: string;
  message: string;
  rating: number;
  projectDescription?: string;
}

/** Fuente de imagen que acepta el builder de Sanity (según su API). */
type ImageBuilderSource = Parameters<
  ReturnType<typeof imageUrlBuilder>['image']
>[0];

/** Fila cruda de GROQ de la proyección de categorías (loadCategories). */
interface RawCategory {
  _id: string;
  nameES?: string;
  nameEN?: string;
  value: PostCategoryType;
}

/** Fila cruda de GROQ de la proyección de posts (loadPosts). */
interface RawPost {
  _id: string;
  slug: string;
  titleES?: string;
  titleEN?: string;
  excerptES?: string;
  excerptEN?: string;
  bodyES?: BodyContent;
  bodyEN?: BodyContent;
  image?: SanityImage;
  publishedAt: string;
  category?: string;
  usefulCount?: number;
}

/** Artículos que viajan con el HTML prerenderizado. */
const POSTS_STATE = makeStateKey<Post[]>('blog-posts');

/** Reseñas que viajan con el HTML prerenderizado. */
const REVIEWS_STATE = makeStateKey<Review[]>('reviews');

@Injectable({
  providedIn: 'root'
})
export class SanityService {
  private client: SanityClient;
  private builder: ReturnType<typeof imageUrlBuilder>;

  private _posts = signal<Post[]>([]);
  private _categories = signal<PostCategory[]>([]);
  private _loading = signal(false);
  private _error = signal<string | null>(null);
  private _reviews = signal<Review[]>([]);

  reviews = this._reviews.asReadonly();
  posts = this._posts.asReadonly();
  loading = this._loading.asReadonly();
  error = this._error.asReadonly();

  postsCount = computed(() => this._posts().length);
  hasError = computed(() => this._error() !== null);
  isReady = computed(() => !this._loading() && this._posts().length > 0);

  private _pendingTasks = inject(PendingTasks);
  private _transferState = inject(TransferState);
  private _router = inject(Router);
  private _isServer = isPlatformServer(inject(PLATFORM_ID));

  constructor() {
    // Mismo contenido que el HTML recibido, para hidratarlo sin parpadeo
    const transferred = this._transferState.get(POSTS_STATE, []);
    this._posts.set(
      transferred.map((post) => ({ ...post, publishedAt: new Date(post.publishedAt) }))
    );

    this._reviews.set(this._transferState.get(REVIEWS_STATE, []));

    this.client = createClient({
      projectId: environment.sanity.projectId,
      dataset: environment.sanity.dataset,
      apiVersion: environment.sanity.apiVersion,
      useCdn: environment.sanity.useCdn,
      token: environment.sanity.token
    });

    this.builder = imageUrlBuilder(this.client);
  }

  async fetch<T = unknown>(
    query: string,
    params?: Record<string, unknown>
  ): Promise<T> {
    try {
      return await this.client.fetch<T>(query, params ?? {});
    } catch (error) {
      this._error.set(`Error fetching data: ${error}`);
      throw error;
    }
  }

  imageBuilder(source: unknown) {
    return this.builder.image(source as ImageBuilderSource);
  }

  portableTextToHtml(blocks: BodyContent): string {
    return toHTML(blocks as unknown as Parameters<typeof toHTML>[0], {
      components: {
        marks: {
          strong: ({ children }) => `<strong>${children}</strong>`,
          em: ({ children }) => `<em>${children}</em>`,
          code: ({ children }) => `<code>${children}</code>`,
          link: ({ value, children }) => {
            const href = (value?.href ?? '#').replace(/"/g, '&quot;');
            const external = /^https?:\/\//.test(href);
            const target = external ? ' target="_blank"' : '';
            const rel = external ? ' rel="noopener noreferrer"' : '';
            return `<a href="${href}"${target}${rel}>${children}</a>`;
          }
        },
        block: {
          normal: ({ children }) => `<p>${children}</p>`,
          h1: ({ children }) => `<h2>${children}</h2>`,
          h2: ({ children }) => `<h2>${children}</h2>`,
          h3: ({ children }) => `<h3>${children}</h3>`
        },
        types: {
          image: ({ value }) => {
            const url = this.imageBuilder(value)?.width(1200).url();
            const alt = (value?.alt ?? '').replace(/"/g, '&quot;');
            return url
              ? `<figure><img src="${url}" alt="${alt}" /></figure>`
              : '';
          }
        },
        list: {
          bullet: ({ children }) => `<ul>${children}</ul>`,
          number: ({ children }) => `<ol>${children}</ol>`
        },
        listItem: ({ children }) => `<li>${children}</li>`
      }
    });
  }

  //#region GET

  async loadCategories(): Promise<void> {
    this._loading.set(this._posts().length === 0);
    this._error.set(null);

    try {
      const query = `*[_type == "category" && defined(publishedAt)]{
        _id,
        nameES, 
        nameEN, 
        value
      }`;

      const rawCategories = await this.fetch<RawCategory[]>(query);

      const categories = rawCategories.map((category) => ({
        id: category._id,
        name: {
          es: category.nameES || '',
          en: category.nameEN || ''
        },
        value: category.value
      }));

      this._categories.set(categories);
    } catch (error) {
      this._error.set(`Error loading categories: ${error}`);
      console.error('Error loading categories:', error);
    } finally {
      this._loading.set(false);
    }
  }

  async loadPosts(): Promise<void> {
    // Retiene el prerenderizado hasta tener los artículos
    const done = this._pendingTasks.add();
    // Con artículos ya en pantalla, se refrescan sin mostrar la carga
    const silent = this._posts().length > 0;
    await this.loadCategories();

    this._loading.set(!silent);
    this._error.set(null);

    try {
      const query = `*[_type == "post" && defined(publishedAt)] | order(publishedAt desc){
        _id, 
        titleES, 
        titleEN, 
        excerptES, 
        excerptEN, 
        bodyES, 
        bodyEN, 
        "slug": slug.current, 
        image, 
        publishedAt,
        "category": category._ref,
        "usefulCount": coalesce(usefulCount, 0)
      }`;

      const rawPosts = await this.fetch<RawPost[]>(query);

      const posts = rawPosts.map((post) => ({
        id: post._id,
        slug: post.slug,
        publishedAt: new Date(post.publishedAt),
        title: {
          es: post.titleES || '',
          en: post.titleEN || ''
        },
        excerpt: {
          es: post.excerptES || '',
          ...(post.excerptEN && { en: post.excerptEN })
        },
        body: {
          es: post.bodyES || [],
          ...(post.bodyEN && { en: post.bodyEN })
        },
        image: post.image || undefined,
        category: this._categories().find(({ id }) => id === post.category)
          ?.value,
        usefulCount: post.usefulCount ?? 0
      }));

      this._posts.set(posts);
      if (this._isServer) this._transferPosts(posts);
    } catch (error) {
      this._error.set(`Error loading posts: ${error}`);
      console.error('Error loading posts:', error);
    } finally {
      this._loading.set(false);
      done();
    }
  }

  /**
   * Reseñas publicadas (los borradores del formulario quedan fuera). `project`
   * es interno y no se pide. Usa el cliente directamente: un fallo aquí no debe
   * marcar el `error` compartido, que es el que muestra el blog.
   */
  async loadReviews(): Promise<void> {
    const done = this._pendingTasks.add();

    try {
      const query = `*[_type == "review" && !(_id in path("drafts.**")) && defined(message) && defined(rating)] | order(coalesce(createdAt, _createdAt) desc){
        name,
        message,
        rating,
        projectDescription
      }`;

      const raw = await this.client.fetch<RawReview[]>(query, {});
      const reviews: Review[] = raw.map((review) => ({
        fullName: review.name || 'Anónimo',
        message: review.message,
        rating: review.rating,
        ...(review.projectDescription && { role: review.projectDescription })
      }));

      this._reviews.set(reviews);
      if (this._isServer) this._transferState.set(REVIEWS_STATE, reviews);
    } catch (error) {
      console.error('Error loading reviews:', error);
    } finally {
      done();
    }
  }

  /** Solo el artículo de la página lleva cuerpo: el resto engordaría el HTML. */
  private _transferPosts(posts: Post[]): void {
    const url = this._router.url;
    this._transferState.set(
      POSTS_STATE,
      posts.map((post) => (url === `/blog/${post.slug}` ? post : { ...post, body: { es: [] } }))
    );
  }

  clearError(): void {
    this._error.set(null);
  }

  refreshPosts(): Promise<void> {
    return this.loadPosts();
  }
  //#endregion
}
