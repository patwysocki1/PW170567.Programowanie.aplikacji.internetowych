import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { CreateEquipmentInput } from './equipment.entity';
import { EquipmentService } from './equipment.service';

@Controller('api/equipment')
export class EquipmentApiController {
  constructor(private readonly equipmentService: EquipmentService) {}

  @Get()
  async list() {
    return await this.equipmentService.findAll();
  }

  // 'stats' musi być przed ':id', inaczej ParseIntPipe dostanie "stats"
  @Get('stats')
  async stats() {
    return await this.equipmentService.stats();
  }

  @Get(':id')
  async show(@Param('id', ParseIntPipe) id: number) {
    const item = await this.equipmentService.findOne(id);
    if (!item) throw new NotFoundException(`Brak sprzętu o id ${id}`);
    return item;
  }

  @Post('reset')
  @HttpCode(200)
  async reset() {
    return await this.equipmentService.reset();
  }

  @Post()
  async create(@Body() body: CreateEquipmentInput) {
    const result = await this.equipmentService.create(body);
    if (!result.ok) throw new BadRequestException(result.errors);
    return result.equipment;
  }

  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CreateEquipmentInput,
  ) {
    const result = await this.equipmentService.update(id, body);
    if (!result.ok) {
      if (result.notFound) {
        throw new NotFoundException(`Brak sprzętu o id ${id}`);
      }
      throw new BadRequestException(result.errors);
    }
    return result.equipment;
  }

  @Post(':id/rent')
  @HttpCode(200)
  async rent(
    @Param('id', ParseIntPipe) id: number,
    @Body() body?: { borrower?: string },
  ) {
    const result = await this.equipmentService.rent(id, body?.borrower);
    if (!result.ok) {
      if (result.notFound) {
        throw new NotFoundException(`Brak sprzętu o id ${id}`);
      }
      throw new BadRequestException(result.errors);
    }
    return result.equipment;
  }

  @Post(':id/return')
  @HttpCode(200)
  async returnItem(@Param('id', ParseIntPipe) id: number) {
    const result = await this.equipmentService.returnEquipment(id);
    if (!result.ok) {
      if (result.notFound) {
        throw new NotFoundException(`Brak sprzętu o id ${id}`);
      }
      throw new BadRequestException(result.errors);
    }
    return result.equipment;
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseIntPipe) id: number) {
    const result = await this.equipmentService.remove(id);
    if (!result.ok) {
      if (result.notFound) {
        throw new NotFoundException(`Brak sprzętu o id ${id}`);
      }
      throw new BadRequestException(result.errors);
    }
  }
}
