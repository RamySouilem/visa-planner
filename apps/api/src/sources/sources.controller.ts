import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface SourceDto {
  key: string;
  url: string;
  publisher: string;
  title: string;
  kind: string;
  language: string;
}

@Controller('sources')
export class SourcesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(): Promise<SourceDto[]> {
    const rows = await this.prisma.source.findMany({ orderBy: { key: 'asc' } });
    return rows.map(({ key, url, publisher, title, kind, language }) => ({
      key,
      url,
      publisher,
      title,
      kind,
      language,
    }));
  }
}
