import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { todayUtc } from '../common/dates.js';
import { ClientKeyGuard, ClientKeyHash } from './client-key.js';
import { MarkAlertsReadDto, SaveJobDto, UpdateProfileDto } from './saved-jobs.dto.js';
import { AlertView, SavedJobsResponse, SavedJobsService, SavedJobView } from './saved-jobs.service.js';

/** Saved jobs of one browser, identified by its X-Client-Key. */
@UseGuards(ClientKeyGuard)
@Controller('saved-jobs')
export class SavedJobsController {
  constructor(private readonly savedJobs: SavedJobsService) {}

  /** POST /v1/saved-jobs: save a job ad (or update it) and check it now. */
  @Post()
  save(@ClientKeyHash() client: string, @Body() dto: SaveJobDto): Promise<SavedJobView> {
    return this.savedJobs.save(client, dto, todayUtc());
  }

  /** GET /v1/saved-jobs[?url=]: every saved job with its latest result and history. */
  @Get()
  list(@ClientKeyHash() client: string, @Query('url') url?: string): Promise<SavedJobsResponse> {
    if (url !== undefined && (url.length === 0 || url.length > 500)) {
      throw new BadRequestException('url must be 1 to 500 characters');
    }
    return this.savedJobs.list(client, todayUtc(), url);
  }

  /** PUT /v1/saved-jobs/profile: use a new profile for every saved job and recheck them. */
  @Put('profile')
  @HttpCode(202)
  updateProfile(@ClientKeyHash() client: string, @Body() dto: UpdateProfileDto): Promise<{ queued: number }> {
    return this.savedJobs.updateProfile(client, dto.profile);
  }

  @Get(':id')
  getOne(@ClientKeyHash() client: string, @Param('id', ParseUUIDPipe) id: string): Promise<SavedJobView> {
    return this.savedJobs.getOne(client, id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@ClientKeyHash() client: string, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.savedJobs.remove(client, id);
  }
}

/** Alerts raised when a rules change altered a saved job's result. */
@UseGuards(ClientKeyGuard)
@Controller('alerts')
export class AlertsController {
  constructor(private readonly savedJobs: SavedJobsService) {}

  /** GET /v1/alerts[?unread=true]: the latest 50 alerts, newest first. */
  @Get()
  list(@ClientKeyHash() client: string, @Query('unread') unread?: string): Promise<AlertView[]> {
    if (unread !== undefined && unread !== 'true' && unread !== 'false') {
      throw new BadRequestException('unread must be true or false');
    }
    return this.savedJobs.alerts(client, unread === 'true');
  }

  /** POST /v1/alerts/read: mark the given alerts, or all of them, as read. */
  @Post('read')
  @HttpCode(200)
  markRead(@ClientKeyHash() client: string, @Body() dto: MarkAlertsReadDto): Promise<{ updated: number }> {
    return this.savedJobs.markRead(client, dto.ids);
  }
}
