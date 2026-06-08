import { Type, applyDecorators } from '@nestjs/common';
import { ApiExtraModels, ApiOkResponse, getSchemaPath } from '@nestjs/swagger';
import {
  PageInfoDTO,
  PaginatedResponseDTO,
} from '../dto/paginated-response.dto';

export function ApiPaginatedResponse<TModel extends Type<unknown>>(
  model: TModel,
): ReturnType<typeof applyDecorators> {
  return applyDecorators(
    ApiExtraModels(PaginatedResponseDTO, PageInfoDTO, model),
    ApiOkResponse({
      schema: {
        allOf: [
          { $ref: getSchemaPath(PaginatedResponseDTO) },
          {
            properties: {
              items: {
                type: 'array',
                items: { $ref: getSchemaPath(model) },
              },
              pageInfo: { $ref: getSchemaPath(PageInfoDTO) },
            },
          },
        ],
      },
    }),
  );
}
