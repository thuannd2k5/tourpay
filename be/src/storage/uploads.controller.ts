import {Body,Controller,Get,Header,Headers,Inject,Param,Post,Put,Req,StreamableFile,UseGuards} from '@nestjs/common';
import {SessionGuard,type AuthRequest} from '../modules/auth/session.guard';
import {UploadsService} from './uploads.service';
function actor(req:AuthRequest){return {userId:req.authSession!.userId,address:req.authSession!.address,sessionBinding:req.authSessionBinding!};}
@Controller('v1')
@UseGuards(SessionGuard)
export class UploadsController {
 constructor(@Inject(UploadsService) readonly uploads:UploadsService){}
 @Post('trips/:tripId/uploads/presign')
 @Header('Cache-Control','no-store')
 presign(@Req() req:AuthRequest,@Param('tripId') id:string,@Body() body:unknown){return this.uploads.presign(actor(req),id,body);}
 @Put('uploads/:id')
 @Header('Cache-Control','no-store')
 upload(@Req() req:AuthRequest,@Param('id') id:string,@Headers('x-upload-token') token:string,@Headers('content-type') mime:string,@Body() body:Buffer){return this.uploads.upload(actor(req),id,token,body,mime??'');}
 @Post('uploads/:id/download')
 @Header('Cache-Control','no-store')
 grant(@Req() req:AuthRequest,@Param('id') id:string){return this.uploads.downloadGrant(actor(req),id);}
 @Get('uploads/:id/content')
 @Header('Cache-Control','private, no-store')
 @Header('X-Content-Type-Options','nosniff')
 @Header('Content-Security-Policy',"default-src 'none'; sandbox")
 async download(@Req() req:AuthRequest,@Param('id') id:string,@Headers('x-upload-token') token:string){const file=await this.uploads.download(actor(req),id,token??'');return new StreamableFile(file.bytes,{type:file.mimeType,disposition:"attachment; filename*=UTF-8''"+encodeURIComponent(file.fileName),length:file.bytes.length});}
}
