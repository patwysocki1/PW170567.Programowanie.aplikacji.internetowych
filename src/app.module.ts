import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { databaseConfig } from './database.config';
import { EquipmentModule } from './equipment/equipment.module';

@Module({
  imports: [
    // Wczytuje .env do process.env — musi stać przed TypeOrmModule
    ConfigModule.forRoot(),
    TypeOrmModule.forRootAsync({
      useFactory: databaseConfig,
    }),
    EquipmentModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
