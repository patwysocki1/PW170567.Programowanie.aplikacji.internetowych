import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Redirect,
  Render,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  CreateEquipmentInput,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_STATUSES,
  EQUIPMENT_STATUS_LABELS,
} from './equipment.entity';
import { EquipmentService } from './equipment.service';

@Controller('equipment')
export class EquipmentController {
  constructor(private readonly equipmentService: EquipmentService) {}

  private async indexViewData(
    errors: string[] = [],
    values: CreateEquipmentInput = {},
  ) {
    return {
      title: 'Katalog sprzętu – UWS',
      items: await this.equipmentService.findAll(),
      stats: await this.equipmentService.stats(),
      categories: EQUIPMENT_CATEGORIES,
      statuses: EQUIPMENT_STATUSES,
      statusLabels: EQUIPMENT_STATUS_LABELS,
      errors,
      values,
    };
  }

  @Get()
  @Render('equipment/index')
  async list() {
    return await this.indexViewData();
  }

  @Get(':id/edit')
  @Render('equipment/edit')
  async editForm(@Param('id', ParseIntPipe) id: number) {
    const item = await this.equipmentService.findOne(id);
    if (!item) throw new NotFoundException(`Brak sprzętu o id ${id}`);

    return {
      title: 'Edycja sprzętu – UWS',
      item,
      categories: EQUIPMENT_CATEGORIES,
      statuses: EQUIPMENT_STATUSES,
      statusLabels: EQUIPMENT_STATUS_LABELS,
      errors: [],
      values: item,
    };
  }

  @Get(':id')
  @Render('equipment/show')
  async show(@Param('id', ParseIntPipe) id: number) {
    const item = await this.equipmentService.findOne(id);
    if (!item) throw new NotFoundException(`Brak sprzętu o id ${id}`);

    return {
      title: `${item.name} – UWS`,
      item,
      statusLabels: EQUIPMENT_STATUS_LABELS,
      errors: [],
    };
  }

  @Post('reset')
  @Redirect('/equipment')
  async reset() {
    await this.equipmentService.reset();
  }

  @Post()
  async create(@Body() body: CreateEquipmentInput, @Res() res: Response) {
    const result = await this.equipmentService.create(body);
    if (result.ok) {
      return res.redirect('/equipment');
    }

    return res
      .status(400)
      .render('equipment/index', await this.indexViewData(result.errors, body));
  }

  @Post(':id/edit')
  async edit(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CreateEquipmentInput,
    @Res() res: Response,
  ) {
    const result = await this.equipmentService.update(id, body);
    if (!result.ok && result.notFound) {
      throw new NotFoundException(`Brak sprzętu o id ${id}`);
    }
    if (result.ok) {
      return res.redirect(`/equipment/${id}`);
    }

    return res.status(400).render('equipment/edit', {
      title: 'Edycja sprzętu – UWS',
      item: await this.equipmentService.findOne(id),
      categories: EQUIPMENT_CATEGORIES,
      statuses: EQUIPMENT_STATUSES,
      statusLabels: EQUIPMENT_STATUS_LABELS,
      errors: result.errors,
      values: body,
    });
  }

  @Post(':id/rent')
  async rent(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { borrower?: string },
    @Res() res: Response,
  ) {
    const result = await this.equipmentService.rent(id, body?.borrower);
    if (!result.ok && result.notFound) {
      throw new NotFoundException(`Brak sprzętu o id ${id}`);
    }
    if (result.ok) {
      return res.redirect('/equipment');
    }

    return res
      .status(400)
      .render('equipment/index', await this.indexViewData(result.errors));
  }

  @Post(':id/return')
  async returnItem(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    const result = await this.equipmentService.returnEquipment(id);
    if (!result.ok && result.notFound) {
      throw new NotFoundException(`Brak sprzętu o id ${id}`);
    }
    if (result.ok) {
      return res.redirect('/equipment');
    }

    return res
      .status(400)
      .render('equipment/index', await this.indexViewData(result.errors));
  }

  @Post(':id/delete')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    const result = await this.equipmentService.remove(id);
    if (!result.ok && result.notFound) {
      throw new NotFoundException(`Brak sprzętu o id ${id}`);
    }
    if (result.ok) {
      return res.redirect('/equipment');
    }

    return res
      .status(400)
      .render('equipment/index', await this.indexViewData(result.errors));
  }
}
