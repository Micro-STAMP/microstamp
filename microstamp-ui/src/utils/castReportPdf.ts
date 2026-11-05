import jsPDF from 'jspdf';



const MARGIN_X = 54; 
const CONTENT_TOP = 84; 
const CONTENT_BOTTOM = 70; 
const COVER_TOP = 64;
const DIAGRAM_MAX_HEIGHT = 430; 
const EVENT_IMAGE_MAX_HEIGHT = 240; 
const FOOTER_TEXT = 'MicroSTAMP — CAST Accident Analysis Report';

const COLORS = {
    textDark: '#1F2430',
    textBody: '#374151',
    textMuted: '#6B7280',
    accent: '#96651E',
    accentSoft: '#D4A056',
    accentBg: '#FBF1E4',
    border: '#E1DED8',
    surface: '#F7F5F2',
    banner: '#1F2430',
    white: '#FFFFFF',
    deadBg: '#F5F5F4'
};

const BADGE_COLORS: Record<string, string> = {
    L: '#B03A2E',
    H: '#C0631A',
    SC: '#2E6DA4',
    T: '#4B5563',
    PLA: '#8A5A2B',
    C: '#3F6E8C',
    CAC: '#2F7D5B'
};
export const SYSTEMIC_FACTOR_BADGE = '#7A4FA3';

function badgeColor(code: string, tone?: string) {
    if (tone) return tone;
    const match = /^([A-Za-z]+)-?\d/.exec(code.trim());
    return (match && BADGE_COLORS[match[1].toUpperCase()]) || COLORS.accent;
}


export interface PdfRef {
    label: string;
    target?: string;
}

export interface PdfImage {
    src: string;
    caption: string;
}

export interface SectionItem {
    anchor?: string;
    bookmark?: string;
    code?: string;
    badgeTone?: string;
    title?: string;
    paragraphs?: string[];
    images?: PdfImage[];
    fields?: { label: string; value: string; target?: string }[];
    links?: { label: string; refs: PdfRef[] }[];
    referencedBy?: PdfRef[];
}

export interface CastReportSection {
    title: string;
    editUrl?: string;
    emptyLabel: string;
    images?: PdfImage[];
    items: SectionItem[];
}

export interface CastReportPart {
    step?: number;
    title: string;
    sections: CastReportSection[];
}

export interface CastReportPdfData {
    analysisId: string;
    analysisName?: string;
    logoUrl?: string;
    parts: CastReportPart[];
}


interface LoadedImage {
    alias: string;
    dataUrl: string;
    format: 'PNG' | 'JPEG';
    width: number;
    height: number;
}

const MIME_SIGNATURES: [string, string][] = [
    ['iVBOR', 'image/png'],
    ['/9j/', 'image/jpeg'],
    ['R0lGOD', 'image/gif'],
    ['UklGR', 'image/webp'],
    ['Qk', 'image/bmp'],
    ['PHN2Zy', 'image/svg+xml'],
    ['PD94', 'image/svg+xml']
];

function toImageUrl(src: string) {
    const value = src.trim();
    if (/^(https?:|\/|blob:)/.test(value)) return value;
    const payload = value.startsWith('data:') ? value.slice(value.indexOf(',') + 1) : value;
    if (value.startsWith('data:') && !value.includes(';base64,')) return value;
    const mime = MIME_SIGNATURES.find(([signature]) => payload.startsWith(signature))?.[1] ?? 'image/png';
    return `data:${mime};base64,${payload}`;
}

function loadHtmlImage(url: string) {
    return new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Image could not be decoded.'));
        img.src = url;
    });
}

async function loadImage(src: string, alias: string): Promise<LoadedImage | null> {
    try {
        const url = toImageUrl(src);
        const el = await loadHtmlImage(url);
        const width = el.naturalWidth || el.width;
        const height = el.naturalHeight || el.height;
        if (!width || !height) return null;

        const mime = url.startsWith('data:') ? url.slice(5, url.indexOf(';')) : '';
        if (mime === 'image/png' || mime === 'image/jpeg') {
            return { alias, dataUrl: url, format: mime === 'image/png' ? 'PNG' : 'JPEG', width, height };
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        ctx.drawImage(el, 0, 0);
        return { alias, dataUrl: canvas.toDataURL('image/png'), format: 'PNG', width, height };
    } catch (err) {
        console.error(err);
        return null;
    }
}


interface TocEntry {
    level: number;
    title: string;
    anchor: string;
}

type Writer = (pdf: PdfBuilder) => void;

class PdfBuilder {
    readonly doc: jsPDF;
    readonly pageWidth: number;
    readonly pageHeight: number;
    readonly contentWidth: number;
    cursorY = CONTENT_TOP;

    private readonly images: Map<string, LoadedImage | null>;

    private readonly measureOnly: boolean;
    private measurer?: PdfBuilder;
    private destinations = new Map<string, { pageNumber: number; top: number }>();

    private pendingLinks: { target: string; options: Record<string, unknown> }[] = [];
    private figureCount = 0;
    private tocTop = 0;

    constructor(images: Map<string, LoadedImage | null>, measureOnly = false) {
        this.doc = new jsPDF({ unit: 'pt', format: 'a4' });
        this.pageWidth = this.doc.internal.pageSize.getWidth();
        this.pageHeight = this.doc.internal.pageSize.getHeight();
        this.contentWidth = this.pageWidth - MARGIN_X * 2;
        this.images = images;
        this.measureOnly = measureOnly;
    }


    private get bottomLimit() {
        return this.measureOnly ? Number.POSITIVE_INFINITY : this.pageHeight - CONTENT_BOTTOM;
    }

    private get usableHeight() {
        return this.pageHeight - CONTENT_BOTTOM - CONTENT_TOP;
    }

    get atPageTop() {
        return this.cursorY <= CONTENT_TOP + 1;
    }

    newPage() {
        this.doc.addPage();
        this.cursorY = CONTENT_TOP;
    }

    private ensureSpace(height: number) {
        if (this.cursorY + height > this.bottomLimit) this.newPage();
    }

    private measure(write: Writer) {
        const measurer = (this.measurer ??= new PdfBuilder(this.images, true));
        measurer.cursorY = 0;
        write(measurer);
        return measurer.cursorY;
    }

    keepTogether(write: Writer) {
        const height = this.measure(write);
        if (height <= this.usableHeight && this.cursorY + height > this.bottomLimit) this.newPage();
        write(this);
    }

    keepWithNext(head: Writer, next: Writer) {
        const headHeight = this.measure(head);
        const nextHeight = this.measure(next);
        const reserve = nextHeight <= this.usableHeight - headHeight ? nextHeight : 120;
        if (!this.atPageTop && this.cursorY + headHeight + reserve > this.bottomLimit) this.newPage();
        head(this);
    }

    spacer(height: number) {
        this.cursorY += height;
    }


    currentPage() {
        return this.doc.getCurrentPageInfo().pageNumber;
    }

    private registerAnchor(anchor: string, offset = 10) {
        if (this.measureOnly) return;
        this.destinations.set(anchor, { pageNumber: this.currentPage(), top: Math.max(this.cursorY - offset, 0) });
    }

    private internalLink(x: number, y: number, w: number, h: number, target: string) {
        if (this.measureOnly) return;
        const options: Record<string, unknown> = {};
        this.pendingLinks.push({ target, options });
        this.doc.link(x, y, w, h, options);
    }

    bookmark(title: string, parent: unknown = null): unknown {
        if (this.measureOnly) return null;
        return this.doc.outline.add(parent, title, { pageNumber: this.currentPage() });
    }


    private font(style: 'normal' | 'bold' | 'italic' | 'bolditalic', size: number, color: string) {
        this.doc.setFont('helvetica', style);
        this.doc.setFontSize(size);
        this.doc.setTextColor(color);
    }

    private split(text: string, width: number) {
        return this.doc.splitTextToSize(text, width) as string[];
    }

    private textLines(lines: string[], x: number, lineHeight: number, target?: string) {
        lines.forEach(line => {
            this.ensureSpace(lineHeight);
            this.doc.text(line, x, this.cursorY, { baseline: 'top' });
            if (target) this.internalLink(x, this.cursorY - 1, this.doc.getTextWidth(line), lineHeight, target);
            this.cursorY += lineHeight;
        });
    }


    cover(title: string, analysisName: string | undefined, meta: string[], logo: LoadedImage | null) {
        let y = COVER_TOP;
        if (logo) {
            const width = 200;
            const height = (width * logo.height) / logo.width;
            this.doc.addImage(logo.dataUrl, logo.format, (this.pageWidth - width) / 2, y, width, height, logo.alias, 'FAST');
            y += height + 20;
        }

        this.font('bold', 22, COLORS.textDark);
        this.doc.text(title, this.pageWidth / 2, y, { align: 'center', baseline: 'top' });
        y += 32;

        if (analysisName) {
            this.font('bold', 14, COLORS.accent);
            this.split(analysisName, this.contentWidth).forEach(line => {
                this.doc.text(line, this.pageWidth / 2, y, { align: 'center', baseline: 'top' });
                y += 19;
            });
            y += 4;
        }

        this.font('normal', 9, COLORS.textMuted);
        meta.forEach(line => {
            this.doc.text(line, this.pageWidth / 2, y, { align: 'center', baseline: 'top' });
            y += 13;
        });

        y += 14;
        this.doc.setDrawColor(COLORS.accentSoft);
        this.doc.setLineWidth(1.4);
        this.doc.line(MARGIN_X, y, this.pageWidth - MARGIN_X, y);
        this.tocTop = y + 26;
    }

    private renderToc(entries: TocEntry[]) {
        this.doc.setPage(1);
        let y = this.tocTop;

        this.font('bold', 12.5, COLORS.accent);
        this.doc.text('TABLE OF CONTENTS', MARGIN_X, y, { baseline: 'top' });
        y += 26;

        const right = this.pageWidth - MARGIN_X;
        entries.forEach((entry, index) => {
            const destination = this.destinations.get(entry.anchor);
            if (!destination) return;
            const isTop = entry.level === 0;
            if (isTop && index > 0) y += 6;
            const lineHeight = isTop ? 19 : 16;
            if (y + lineHeight > this.pageHeight - CONTENT_BOTTOM) return;

            const x = MARGIN_X + entry.level * 16;
            this.font(isTop ? 'bold' : 'normal', isTop ? 10.5 : 9.6, isTop ? COLORS.textDark : COLORS.textBody);
            const pageLabel = String(destination.pageNumber);
            const pageWidth = this.doc.getTextWidth(pageLabel);
            const title = this.split(entry.title, right - x - pageWidth - 40)[0];
            this.doc.text(title, x, y, { baseline: 'top' });
            this.doc.text(pageLabel, right, y, { align: 'right', baseline: 'top' });

            // Dotted leader between the title and the page number.
            const leaderStart = x + this.doc.getTextWidth(title) + 6;
            const leaderEnd = right - pageWidth - 6;
            if (leaderEnd > leaderStart) {
                this.doc.setDrawColor(COLORS.border);
                this.doc.setLineWidth(0.8);
                this.doc.setLineDashPattern([0.8, 2.4], 0);
                const baseline = y + (isTop ? 9 : 8);
                this.doc.line(leaderStart, baseline, leaderEnd, baseline);
                this.doc.setLineDashPattern([], 0);
            }

            this.internalLink(x, y - 2, right - x, lineHeight - 2, entry.anchor);
            y += lineHeight;
        });
    }


    stepHeading(step: number, title: string, anchor: string) {
        this.registerAnchor(anchor, 0);
        const height = 58;
        const y = this.cursorY;
        this.doc.setFillColor(COLORS.banner);
        this.doc.roundedRect(MARGIN_X, y, this.contentWidth, height, 6, 6, 'F');

        const cx = MARGIN_X + 32;
        const cy = y + height / 2;
        this.doc.setFillColor(COLORS.accentSoft);
        this.doc.circle(cx, cy, 16, 'F');
        this.font('bold', 15, COLORS.banner);
        this.doc.text(String(step), cx, cy, { align: 'center', baseline: 'middle' });

        const textX = MARGIN_X + 62;
        this.font('bold', 8.5, COLORS.accentSoft);
        this.doc.text(`CAST STEP ${step}`, textX, y + 15, { baseline: 'top' });
        this.font('bold', 15, COLORS.white);
        this.doc.text(this.split(title, this.contentWidth - 80)[0], textX, y + 28, { baseline: 'top' });

        this.cursorY = y + height + 26;
    }

    sectionTitle(title: string, anchor: string) {
        this.registerAnchor(anchor, 8);
        this.font('bold', 12.5, COLORS.accent);
        this.doc.text(title.toUpperCase(), MARGIN_X, this.cursorY, { baseline: 'top' });
        this.cursorY += 18;
        this.doc.setDrawColor(COLORS.accentSoft);
        this.doc.setLineWidth(0.9);
        this.doc.line(MARGIN_X, this.cursorY, this.pageWidth - MARGIN_X, this.cursorY);
        this.cursorY += 16;
    }

    itemHeading(code: string | undefined, title: string | undefined, anchor?: string, tone?: string) {
        const lineHeight = 14;
        let textX = MARGIN_X;
        let badgeWidth = 0;
        if (code) {
            this.font('bold', 8.2, COLORS.white);
            badgeWidth = Math.min(this.doc.getTextWidth(code) + 14, this.contentWidth * 0.5);
            textX += badgeWidth + 8;
        }
        this.font('bold', 10.5, COLORS.textDark);
        const titleLines = title ? this.split(title, this.pageWidth - MARGIN_X - textX) : [];
        this.ensureSpace(Math.max(16, titleLines.length * lineHeight) + 8);
        if (anchor) this.registerAnchor(anchor);

        const y = this.cursorY;
        if (code) {
            this.doc.setFillColor(badgeColor(code, tone));
            this.doc.roundedRect(MARGIN_X, y, badgeWidth, 16, 3, 3, 'F');
            this.font('bold', 8.2, COLORS.white);
            const label = this.split(code, badgeWidth - 12)[0];
            this.doc.text(label, MARGIN_X + badgeWidth / 2, y + 8.4, { align: 'center', baseline: 'middle' });
        }
        this.font('bold', 10.5, COLORS.textDark);
        titleLines.forEach((line, i) => {
            this.doc.text(line, textX, y + 2 + i * lineHeight, { baseline: 'top' });
        });

        this.cursorY = y + Math.max(16, titleLines.length * lineHeight) + 8;
    }


    paragraph(text: string, opts: { italic?: boolean } = {}) {
        this.font(opts.italic ? 'italic' : 'normal', 9.8, opts.italic ? COLORS.textMuted : COLORS.textBody);
        this.textLines(this.split(text, this.contentWidth), MARGIN_X, 14);
        this.cursorY += 6;
    }

    private fieldLabel(label: string) {
        this.font('bold', 7.6, COLORS.textMuted);
        this.doc.text(label.toUpperCase(), MARGIN_X, this.cursorY, { baseline: 'top' });
        this.cursorY += 12;
    }

    labeledField(label: string, value: string, target?: string) {
        this.ensureSpace(12 + 14);
        this.fieldLabel(label);
        this.font('normal', 9.6, target ? COLORS.accent : COLORS.textBody);
        this.textLines(this.split(value, this.contentWidth), MARGIN_X, 13.5, target);
        this.cursorY += 7;
    }

    chips(label: string, items: PdfRef[]) {
        if (items.length === 0) return;

        const maxChipWidth = Math.min(this.contentWidth, 260);
        const paddingX = 8;
        const paddingY = 5;
        const lineHeight = 10.5;
        const gapX = 6;
        const gapY = 6;

        this.ensureSpace(12 + 22);
        this.fieldLabel(label);

        let x = MARGIN_X;
        let rowTop = this.cursorY;
        let rowHeight = 0;

        items.forEach(({ label: text, target }) => {
            this.font('normal', 8.3, target ? COLORS.accent : COLORS.textMuted);
            const lines = this.split(text, maxChipWidth - paddingX * 2);
            const chipWidth = Math.max(...lines.map(line => this.doc.getTextWidth(line))) + paddingX * 2;
            const chipHeight = lines.length * lineHeight + paddingY * 2;

            if (x > MARGIN_X && x + chipWidth > this.pageWidth - MARGIN_X) {
                x = MARGIN_X;
                this.cursorY = rowTop + rowHeight + gapY;
                rowHeight = 0;
            }
            if (x === MARGIN_X) {
                this.ensureSpace(chipHeight);
                rowTop = this.cursorY;
            }

            this.doc.setDrawColor(target ? COLORS.accentSoft : COLORS.border);
            this.doc.setLineWidth(0.7);
            this.doc.setFillColor(target ? COLORS.accentBg : COLORS.deadBg);
            this.doc.roundedRect(x, rowTop, chipWidth, chipHeight, 3, 3, 'FD');
            lines.forEach((line, i) => {
                this.doc.text(line, x + paddingX, rowTop + paddingY + lineHeight * i + 0.5, { baseline: 'top' });
            });
            if (target) this.internalLink(x, rowTop, chipWidth, chipHeight, target);

            x += chipWidth + gapX;
            rowHeight = Math.max(rowHeight, chipHeight);
        });

        this.cursorY = rowTop + rowHeight + 10;
    }

    image(img: PdfImage, maxHeight: number) {
        const loaded = this.images.get(img.src);
        this.figureCount += 1;
        const caption = `Figure ${this.figureCount} — ${img.caption}`;

        if (!loaded) {
            this.notice(`${caption} (the image could not be rendered).`);
            return;
        }

        this.font('italic', 8.6, COLORS.textMuted);
        const captionLines = this.split(caption, this.contentWidth - 40);
        const captionHeight = captionLines.length * 11.5;


        const ratio = loaded.width / loaded.height;
        let width = Math.min(this.contentWidth - 12, loaded.width * 0.75);
        let height = width / ratio;
        if (height > maxHeight) {
            height = maxHeight;
            width = height * ratio;
        }
        const pad = 6;
        const boxWidth = width + pad * 2;
        const boxHeight = height + pad * 2;
        this.ensureSpace(boxHeight + 8 + captionHeight);

        const x = (this.pageWidth - boxWidth) / 2;
        const y = this.cursorY;
        if (!this.measureOnly) {
            this.doc.setFillColor(COLORS.white);
            this.doc.setDrawColor(COLORS.border);
            this.doc.setLineWidth(0.8);
            this.doc.roundedRect(x, y, boxWidth, boxHeight, 4, 4, 'FD');
            this.doc.addImage(loaded.dataUrl, loaded.format, x + pad, y + pad, width, height, loaded.alias, 'FAST');
        }
        this.cursorY = y + boxHeight + 8;

        this.font('italic', 8.6, COLORS.textMuted);
        captionLines.forEach(line => {
            this.doc.text(line, this.pageWidth / 2, this.cursorY, { align: 'center', baseline: 'top' });
            this.cursorY += 11.5;
        });
        this.cursorY += 12;
    }

    notice(text: string, link?: { label: string; url: string }) {
        const paddingX = 14;
        this.font('normal', 9, COLORS.accent);
        const linkWidth = link ? this.doc.getTextWidth(link.label) : 0;
        this.font('italic', 9.4, COLORS.textMuted);
        const lines = this.split(text, this.contentWidth - paddingX * 2 - (link ? linkWidth + 16 : 0));
        const height = Math.max(38, lines.length * 13 + 22);
        this.ensureSpace(height);

        const y = this.cursorY;
        this.doc.setFillColor(COLORS.surface);
        this.doc.setDrawColor(COLORS.border);
        this.doc.setLineWidth(0.7);
        this.doc.roundedRect(MARGIN_X, y, this.contentWidth, height, 4, 4, 'FD');
        this.doc.setFillColor(COLORS.accentSoft);
        this.doc.rect(MARGIN_X, y, 3, height, 'F');

        this.font('italic', 9.4, COLORS.textMuted);
        const textTop = y + (height - lines.length * 13) / 2 + 1;
        lines.forEach((line, i) => this.doc.text(line, MARGIN_X + paddingX, textTop + i * 13, { baseline: 'top' }));

        if (link) {
            this.font('bold', 9, COLORS.accent);
            const linkX = this.pageWidth - MARGIN_X - paddingX - linkWidth;
            this.doc.text(link.label, linkX, y + height / 2, { baseline: 'middle' });
            if (!this.measureOnly) this.doc.link(linkX, y + height / 2 - 7, linkWidth, 14, { url: link.url });
        }
        this.cursorY = y + height + 14;
    }

    divider() {
        this.cursorY += 2;
        this.doc.setDrawColor(COLORS.border);
        this.doc.setLineWidth(0.6);
        this.doc.line(MARGIN_X, this.cursorY, this.pageWidth - MARGIN_X, this.cursorY);
        this.cursorY += 16;
    }


    finalize(fileName: string, toc: TocEntry[], header: { analysisName?: string; logo: LoadedImage | null }) {
        this.renderToc(toc);

        this.pendingLinks.forEach(({ target, options }) => {
            const destination = this.destinations.get(target);
            if (destination) Object.assign(options, destination);
        });

        const totalPages = this.doc.getNumberOfPages();
        const right = this.pageWidth - MARGIN_X;
        for (let i = 1; i <= totalPages; i++) {
            this.doc.setPage(i);

            if (i > 1) {
                let textRight = right;
                if (header.logo) {
                    const height = 18;
                    const width = (height * header.logo.width) / header.logo.height;
                    this.doc.addImage(header.logo.dataUrl, header.logo.format, right - width, 28, width, height, header.logo.alias, 'FAST');
                    textRight = right - width - 16;
                }
                this.font('bold', 8.6, COLORS.textDark);
                const name = header.analysisName || 'CAST Analysis';
                this.doc.text(this.split(name, textRight - MARGIN_X)[0], MARGIN_X, 31, { baseline: 'top' });
                this.font('normal', 7.6, COLORS.textMuted);
                this.doc.text('CAST Accident Analysis', MARGIN_X, 42, { baseline: 'top' });
                this.doc.setDrawColor(COLORS.border);
                this.doc.setLineWidth(0.6);
                this.doc.line(MARGIN_X, 56, right, 56);
            }

            const footerLine = this.pageHeight - 48;
            this.doc.setDrawColor(COLORS.border);
            this.doc.setLineWidth(0.6);
            this.doc.line(MARGIN_X, footerLine, right, footerLine);
            this.font('normal', 7.8, COLORS.textMuted);
            this.doc.text(FOOTER_TEXT, MARGIN_X, footerLine + 10, { baseline: 'top' });
            this.doc.text(`Página ${i} de ${totalPages}`, right, footerLine + 10, { align: 'right', baseline: 'top' });
        }
        this.doc.save(fileName);
    }
}


function writeItem(pdf: PdfBuilder, item: SectionItem, sectionBookmark: unknown) {
    pdf.itemHeading(item.code, item.title, item.anchor, item.badgeTone);
    const bookmark = item.bookmark ?? item.code;
    if (bookmark) pdf.bookmark(bookmark, sectionBookmark);
    item.paragraphs?.forEach(text => pdf.paragraph(text));
    item.images?.forEach(img => pdf.image(img, EVENT_IMAGE_MAX_HEIGHT));
    item.fields?.forEach(field => pdf.labeledField(field.label, field.value, field.target));
    item.links?.forEach(group => pdf.chips(group.label, group.refs));
    if (item.referencedBy) pdf.chips('Referenced by', item.referencedBy);
}

function writeSection(
    pdf: PdfBuilder,
    section: CastReportSection,
    anchor: string,
    parentBookmark: unknown,
    toc: TocEntry[],
    level: number
) {
    const images = section.images ?? [];
    const isEmpty = section.items.length === 0 && images.length === 0;
    const emptyNotice: Writer = p =>
        p.notice(section.emptyLabel, section.editUrl ? { label: 'Edit this section »', url: section.editUrl } : undefined);

    if (!pdf.atPageTop) pdf.spacer(14);

    const firstBlock: Writer = isEmpty
        ? emptyNotice
        : images.length > 0
          ? p => p.image(images[0], DIAGRAM_MAX_HEIGHT)
          : p => writeItem(p, section.items[0], null);
    pdf.keepWithNext(p => p.sectionTitle(section.title, anchor), firstBlock);

    const sectionBookmark = pdf.bookmark(section.title, parentBookmark);
    toc.push({ level, title: section.title, anchor });

    if (isEmpty) {
        emptyNotice(pdf);
        return;
    }

    images.forEach(img => pdf.image(img, DIAGRAM_MAX_HEIGHT));
    section.items.forEach((item, index) => {
        pdf.keepTogether(p => writeItem(p, item, sectionBookmark));
        if (index < section.items.length - 1) pdf.divider();
    });
    pdf.spacer(8);
}

function collectImageSources(parts: CastReportPart[]) {
    const sources = new Set<string>();
    parts.forEach(part =>
        part.sections.forEach(section => {
            section.images?.forEach(img => sources.add(img.src));
            section.items.forEach(item => item.images?.forEach(img => sources.add(img.src)));
        })
    );
    return Array.from(sources);
}

export async function generateCastReportPdf(data: CastReportPdfData) {
    const sources = collectImageSources(data.parts);
    const [logo, ...loaded] = await Promise.all([
        data.logoUrl ? loadImage(data.logoUrl, 'microstamp-logo') : Promise.resolve(null),
        ...sources.map((src, i) => loadImage(src, `cast-img-${i}`))
    ]);
    const images = new Map(sources.map((src, i) => [src, loaded[i]] as const));

    const pdf = new PdfBuilder(images);
    pdf.cover('CAST Accident Analysis Report', data.analysisName, [
        `Analysis ID: ${data.analysisId}`,
        `Generated on ${new Date().toLocaleString()}`
    ], logo);

    const toc: TocEntry[] = [];
    data.parts.forEach((part, partIndex) => {
        pdf.newPage();
        let parentBookmark: unknown = null;
        if (part.step) {
            const anchor = `cast-step-${part.step}`;
            const label = `Step ${part.step} — ${part.title}`;
            pdf.stepHeading(part.step, part.title, anchor);
            parentBookmark = pdf.bookmark(label);
            toc.push({ level: 0, title: label, anchor });
        }
        part.sections.forEach((section, sectionIndex) => {
            writeSection(pdf, section, `section-${partIndex}-${sectionIndex}`, parentBookmark, toc, part.step ? 1 : 0);
        });
    });

    pdf.finalize(`cast-report-${data.analysisId}.pdf`, toc, { analysisName: data.analysisName, logo });
}
