import { CommonModule } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  OnDestroy,
  OnInit,
  signal
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { BodyContent } from '../../../core/models/sanity.models';
import { LangService } from '../../../core/services/lang.service';
import { SITE_URL, SeoService } from '../../../core/services/seo.service';
import { LoadingComponent } from '../../../shared/components/loading/loading.component';
import { LangTagPipe } from '../../../shared/pipes/lang-tag.pipe';
import { PostCategoryType } from '../models/blog-filter.model';
import { BlogViewModel } from '../models/blog-view-model.model';
import { Post } from '../models/post.model';
import { ProcessedPost } from '../models/processed-post.model';
import { SanityService } from './../../../core/services/sanity.service';
import { BlogArticleComponent } from './blog-article/blog-article.component';
import { BlogFilterComponent } from './blog-filter/blog-filter.component';
import { PostCardComponent } from './post-card/post-card.component';
import { HighlightTextComponent } from '../../../shared/components/highlight-text/highlight-text.component';

@Component({
  selector: 'app-blog',
  standalone: true,
  imports: [
    CommonModule,
    TranslateModule,
    HighlightTextComponent,
    RouterModule,
    PostCardComponent,
    LoadingComponent,
    BlogFilterComponent,
    BlogArticleComponent
  ],
  providers: [LangTagPipe],
  templateUrl: './blog.component.html',
  styleUrls: ['./blog.component.scss']
})
export class BlogComponent implements OnInit, OnDestroy {
  private _sanityService = inject(SanityService);
  private _sanitizer = inject(DomSanitizer);
  private _langTagPipe = inject(LangTagPipe);
  private _activatedRoute = inject(ActivatedRoute);
  private _langService = inject(LangService);
  private _seo = inject(SeoService);
  private _routeSubscription?: Subscription;

  private _currentSlug = signal<string | null>(null);
  private _currentFilter = signal<PostCategoryType | null>(null);

  currentLang = computed(() => this._langService.currentLanguage());

  processedArticles = computed(() => {
    const posts = this._sanityService.posts();

    const langCode = this.currentLang()?.startsWith('en') ? 'en' : 'es';

    return posts
      .map((article) => this._processPost(article, langCode))
      .filter((p) => p.publishedAt.getTime() <= Date.now())
      .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  });

  filteredPosts = computed(() => {
    const allPosts = this.processedArticles();
    const currentFilter = this._currentFilter();

    if (currentFilter === null) return allPosts;

    return allPosts.filter((post) => post.category === currentFilter);
  });

  selectedPost = computed(() => {
    const slug = this._currentSlug();
    if (!slug) return null;
    return (
      this.processedArticles().find((article) => article.slug === slug) ?? null
    );
  });

  // Artículos adyacentes al seleccionado en el listado (desc por
  // publishedAt): next = el más nuevo (i-1), previous = el más viejo (i+1);
  // null en los bordes del listado.
  adjacentPosts = computed(() => {
    const arr = this.processedArticles();
    const i = arr.findIndex((a) => a.slug === this._currentSlug());
    return {
      previous: i >= 0 && i < arr.length - 1 ? arr[i + 1] : null,
      next: i > 0 ? arr[i - 1] : null
    };
  });

  vm = computed(
    (): BlogViewModel => ({
      posts: this.filteredPosts(),
      hasSlug: !!this._currentSlug(),
      selectedPost: this.selectedPost(),
      previousPost: this.adjacentPosts().previous,
      nextPost: this.adjacentPosts().next,
      currentLocale: this.currentLang()
    })
  );

  posts = this._sanityService.posts;
  loading = this._sanityService.loading;
  error = this._sanityService.error;
  hasError = this._sanityService.hasError;

  constructor() {
    // El artículo llega de Sanity después de la navegación: sustituye los
    // metadatos genéricos que fijó la TitleStrategy.
    effect(() => {
      const post = this.selectedPost();
      if (!post) return;

      const path = `/blog/${post.slug}`;
      this._seo.apply({
        title: `${post.title} | Nomacoda`,
        description: post.excerpt,
        path,
        image: post.imageUrl || undefined,
        type: 'article',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: post.title,
          description: post.excerpt,
          datePublished: post.publishedAt.toISOString(),
          inLanguage: this.currentLang(),
          url: SITE_URL + path,
          ...(post.imageUrl && { image: post.imageUrl }),
          author: { '@type': 'Person', name: 'Diego Carneiro' }
        }
      });
    });
  }

  async ngOnInit() {
    // El slug primero: al hidratar, el artículo ya está disponible
    this._routeSubscription = this._activatedRoute.paramMap.subscribe(
      (params) => {
        const slug = params.get('slug');
        this._currentSlug.set(slug);
      }
    );
    await this._sanityService.loadPosts();
  }

  ngOnDestroy() {
    this._routeSubscription?.unsubscribe();
  }

  get currentLocale(): string {
    return this._langService.currentLanguage();
  }

  refreshPosts(): Promise<void> {
    return this._sanityService.refreshPosts();
  }

  clearError(): void {
    this._sanityService.clearError();
  }

  onFilterChange(category: PostCategoryType | null): void {
    this._currentFilter.set(category);
  }

  private _processPost(article: Post, langCode: 'es' | 'en'): ProcessedPost {
    const title =
      langCode === 'en' && article.title.en
        ? article.title.en
        : article.title.es;

    const excerpt =
      langCode === 'en' && article.excerpt.en
        ? article.excerpt.en
        : article.excerpt.es;

    const bodyContent: BodyContent =
      langCode === 'en' && article.body.en ? article.body.en : article.body.es;

    const rawHtml = this._sanityService.portableTextToHtml(bodyContent);
    const tagged = this._langTagPipe.transform(rawHtml);
    const safeHtml = this._sanitizer.bypassSecurityTrustHtml(tagged);

    const imageUrl = article.image
      ? this._sanityService
          .imageBuilder(article.image)
          .width(1200)
          .height(655)
          .url()
      : '';

    return {
      id: article.id,
      slug: article.slug,
      publishedAt: article.publishedAt,
      title,
      excerpt,
      body: safeHtml,
      imageUrl,
      image: article.image,
      category: article.category,
      usefulCount: article.usefulCount
    };
  }
}
