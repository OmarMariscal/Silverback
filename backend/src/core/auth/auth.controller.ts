import { HttpErrorDto } from '@core/common/dto/response/http-error.dto';
import { AllowWithoutCenter } from '@core/decorators/allow-without-center.decorator';
import { UsuarioActual } from '@core/decorators/usuario-actual.decorador';
import { JwtAuthGuard } from '@core/guards/jwt.guard';
import type { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { AceptarInvitacionRequestDto } from './dto/request/aceptar-invitacion.request.dto';
import { AuthLoginRequestDto } from './dto/request/auth-login.request.dto';
import { CambiarPasswordRequestDto } from './dto/request/cambiar-password.request.dto';
import { RecuperarPasswordRequestDto } from './dto/request/recuperar-password.request.dto';
import { RestablecerPasswordRequestDto } from './dto/request/restablecer-password.request.dto';
import { ValidarTokenRequestDto } from './dto/request/validar-token.request.dto';
import { AuthSessionResponseDto } from './dto/response/auth-session.response.dto';
import { MensajeOperacionResponseDto } from './dto/response/mensaje-operacion.response.dto';
import { ValidarInvitacionResponseDto } from './dto/response/validar-invitacion.response.dto';
import { ValidarTokenRecuperacionResponseDto } from './dto/response/validar-token-recuperacion.response.dto';
import { AuthThrottlerGuard } from './guards/auth-throttler.guard';
import {
  COOKIE_REFRESH_TOKEN,
  establecerCookiesSesion,
  extraerCookie,
  extraerMetadatosRequest,
  limpiarCookiesSesion,
  validarHeaderCsrf,
} from './utils/auth-cookies.util';

@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    operationId: 'authLogin',
    summary: 'Iniciar sesión con credenciales institucionales',
    description:
      'Emite cookies HttpOnly sb_access_token y sb_refresh_token sin exponer tokens en el JSON.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Inicio de sesión exitoso.',
    type: AuthSessionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Credenciales inválidas o cuenta inhabilitada.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.TOO_MANY_REQUESTS,
    description: 'Cuenta bloqueada temporalmente o exceso de solicitudes.',
    type: HttpErrorDto,
  })
  async login(
    @Body() dto: AuthLoginRequestDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionResponseDto> {
    const resultado = await this.authService.login(
      dto,
      extraerMetadatosRequest(req),
    );
    establecerCookiesSesion(
      res,
      resultado.cookies,
      this.authService.getAccessMaxAgeMs(),
      this.authService.isProduction(),
    );
    return resultado.response;
  }

  @Get('me')
  @SkipThrottle()
  @UseGuards(JwtAuthGuard)
  @AllowWithoutCenter()
  @ApiCookieAuth('cookieAuth')
  @ApiBearerAuth('bearerAuth')
  @ApiOperation({
    operationId: 'authMe',
    summary: 'Obtener la sesión vigente del usuario autenticado',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Sesión válida e hidratada.',
    type: AuthSessionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Sesión ausente, expirada, revocada o cuenta inactiva.',
    type: HttpErrorDto,
  })
  me(@UsuarioActual() sesion: SesionUsuario): AuthSessionResponseDto {
    return this.authService.obtenerSesionActual(sesion);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiCookieAuth('refreshCookieAuth')
  @ApiOperation({
    operationId: 'authRefresh',
    summary: 'Renovar Access Token mediante rotación de Refresh Token',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Sesión renovada con rotación exitosa.',
    type: AuthSessionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Refresh token inválido, expirado o revocado.',
    type: HttpErrorDto,
  })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionResponseDto> {
    validarHeaderCsrf(req);
    const refreshToken = extraerCookie(req, COOKIE_REFRESH_TOKEN);

    try {
      const resultado = await this.authService.refresh(
        refreshToken,
        extraerMetadatosRequest(req),
      );
      establecerCookiesSesion(
        res,
        resultado.cookies,
        this.authService.getAccessMaxAgeMs(),
        this.authService.isProduction(),
      );
      return resultado.response;
    } catch (error) {
      limpiarCookiesSesion(res, this.authService.isProduction());
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @SkipThrottle()
  @UseGuards(JwtAuthGuard)
  @AllowWithoutCenter()
  @ApiCookieAuth('cookieAuth')
  @ApiBearerAuth('bearerAuth')
  @ApiOperation({
    operationId: 'authLogout',
    summary: 'Cerrar sesión del dispositivo actual',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Sesión cerrada correctamente.',
    type: MensajeOperacionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Sesión ausente, expirada, revocada o cuenta inactiva.',
    type: HttpErrorDto,
  })
  async logout(
    @UsuarioActual() sesion: SesionUsuario,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MensajeOperacionResponseDto> {
    const refreshToken = extraerCookie(req, COOKIE_REFRESH_TOKEN);
    const response = await this.authService.logout(
      sesion,
      refreshToken,
      extraerMetadatosRequest(req),
    );
    limpiarCookiesSesion(res, this.authService.isProduction());
    return response;
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @SkipThrottle()
  @UseGuards(JwtAuthGuard)
  @AllowWithoutCenter()
  @ApiCookieAuth('cookieAuth')
  @ApiBearerAuth('bearerAuth')
  @ApiOperation({
    operationId: 'authLogoutAll',
    summary: 'Cerrar todas las sesiones activas en todos los dispositivos',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Todas las sesiones fueron revocadas.',
    type: MensajeOperacionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Sesión ausente, expirada, revocada o cuenta inactiva.',
    type: HttpErrorDto,
  })
  async logoutAll(
    @UsuarioActual() sesion: SesionUsuario,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MensajeOperacionResponseDto> {
    const response = await this.authService.logoutAll(
      sesion,
      extraerMetadatosRequest(req),
    );
    limpiarCookiesSesion(res, this.authService.isProduction());
    return response;
  }

  @Post('cambiar-password')
  @HttpCode(HttpStatus.OK)
  @SkipThrottle()
  @UseGuards(JwtAuthGuard)
  @AllowWithoutCenter()
  @ApiCookieAuth('cookieAuth')
  @ApiBearerAuth('bearerAuth')
  @ApiOperation({
    operationId: 'authCambiarPassword',
    summary: 'Cambiar contraseña estando autenticado',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Contraseña actualizada y otras sesiones revocadas.',
    type: MensajeOperacionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Política de contraseña incumplida o igual a la actual.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Contraseña actual incorrecta o sesión inválida.',
    type: HttpErrorDto,
  })
  async cambiarPassword(
    @UsuarioActual() sesion: SesionUsuario,
    @Body() dto: CambiarPasswordRequestDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MensajeOperacionResponseDto> {
    const resultado = await this.authService.cambiarPassword(
      sesion,
      dto,
      extraerMetadatosRequest(req),
    );
    establecerCookiesSesion(
      res,
      resultado.cookies,
      this.authService.getAccessMaxAgeMs(),
      this.authService.isProduction(),
    );
    return resultado.response;
  }

  @Post('recuperar-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    operationId: 'authSolicitarRecuperacion',
    summary:
      'Solicitar enlace temporal de recuperación de contraseña (autoservicio)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Solicitud procesada sin revelar existencia de la cuenta.',
    type: MensajeOperacionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Correo electrónico inválido.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.TOO_MANY_REQUESTS,
    description: 'Límite de solicitudes excedido.',
    type: HttpErrorDto,
  })
  solicitarRecuperacion(
    @Body() dto: RecuperarPasswordRequestDto,
    @Req() req: Request,
  ): Promise<MensajeOperacionResponseDto> {
    return this.authService.solicitarRecuperacion(
      dto,
      extraerMetadatosRequest(req),
    );
  }

  @Post('restablecer-password/validar')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @UseGuards(AuthThrottlerGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    operationId: 'authValidarTokenRecuperacion',
    summary: 'Pre-validar vigencia de un token de recuperación sin consumirlo',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Token vigente y listo para usarse.',
    type: ValidarTokenRecuperacionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Token inválido, expirado o ya utilizado.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.TOO_MANY_REQUESTS,
    description: 'Límite de solicitudes excedido.',
    type: HttpErrorDto,
  })
  validarTokenRecuperacion(
    @Body() dto: ValidarTokenRequestDto,
  ): Promise<ValidarTokenRecuperacionResponseDto> {
    return this.authService.validarTokenRecuperacion(dto.token);
  }

  @Post('restablecer-password')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @UseGuards(AuthThrottlerGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    operationId: 'authRestablecerPassword',
    summary: 'Definir nueva contraseña mediante token de recuperación',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Contraseña restablecida con éxito.',
    type: MensajeOperacionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'La nueva contraseña no cumple la política de seguridad.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Token inválido, expirado o ya utilizado.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.TOO_MANY_REQUESTS,
    description: 'Límite de solicitudes excedido.',
    type: HttpErrorDto,
  })
  async restablecerPassword(
    @Body() dto: RestablecerPasswordRequestDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MensajeOperacionResponseDto> {
    const response = await this.authService.restablecerPassword(
      dto,
      extraerMetadatosRequest(req),
    );
    limpiarCookiesSesion(res, this.authService.isProduction());
    return response;
  }

  @Post('invitaciones/validar')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @UseGuards(AuthThrottlerGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    operationId: 'authValidarInvitacion',
    summary: 'Pre-validar token de invitación y obtener datos de solo lectura',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Invitación válida con metadatos de solo lectura.',
    type: ValidarInvitacionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Token inválido, expirado, revocado o ya utilizado.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'El centro destino ya cuenta con un Contralor Titular activo.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.TOO_MANY_REQUESTS,
    description: 'Límite de solicitudes excedido.',
    type: HttpErrorDto,
  })
  validarInvitacion(
    @Body() dto: ValidarTokenRequestDto,
  ): Promise<ValidarInvitacionResponseDto> {
    return this.authService.validarInvitacion(dto.token);
  }

  @Post('invitaciones/aceptar')
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  @UseGuards(AuthThrottlerGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    operationId: 'authAceptarInvitacion',
    summary: 'Aceptar invitación, crear contraseña y abrir sesión',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Cuenta activada y sesión iniciada automáticamente.',
    type: AuthSessionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Política de contraseña incumplida o centro inactivo.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Token inválido, expirado, revocado o ya utilizado.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Conflicto de centro ocupado o correo ya registrado.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.TOO_MANY_REQUESTS,
    description: 'Límite de solicitudes excedido.',
    type: HttpErrorDto,
  })
  async aceptarInvitacion(
    @Body() dto: AceptarInvitacionRequestDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionResponseDto> {
    const refreshPrevio = extraerCookie(req, COOKIE_REFRESH_TOKEN);
    const resultado = await this.authService.aceptarInvitacion(
      dto,
      refreshPrevio,
      extraerMetadatosRequest(req),
    );
    establecerCookiesSesion(
      res,
      resultado.cookies,
      this.authService.getAccessMaxAgeMs(),
      this.authService.isProduction(),
    );
    return resultado.response;
  }
}
