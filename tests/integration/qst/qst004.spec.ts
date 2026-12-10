import { denied, ok } from '../exm/exm.helper';
import { createExamBody, examApi, useQstFixture } from './qst.helper';

const cloudinaryEnabled = process.env.QST_CLOUDINARY_INTEGRATION === 'yes';
const cloudTest = cloudinaryEnabled ? it : it.skip;
const tinyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jQioAAAAASUVORK5CYII=', 'base64');

describe('QST004 - Integration: Media của câu hỏi', () => {
  const fixture = useQstFixture();

  cloudTest('IT-QST004-01: Upload media trả về URL và public ID từ Cloudinary', async () => {
    const f = fixture();
    const response = await f.http('post', '/cloudinaries/media').field('folder', f.namespace).attach('file', tinyPng, { filename: 'tiny.png', contentType: 'image/png' });
    const data = ok(response);
    expect(data).toMatchObject({ secure_url: expect.stringMatching(/^https:\/\//), public_id: expect.stringContaining(f.namespace) });
  });

  it('IT-QST004-02: Tệp sai định dạng bị chặn trước khi gọi Cloudinary', async () => {
    const f = fixture();
    const response = await f.http('post', '/cloudinaries/media').field('folder', f.namespace)
      .attach('file', Buffer.from('not an image'), { filename: 'bad.txt', contentType: 'text/plain' });
    denied(response);
  });

  cloudTest('IT-QST004-03: Xóa media gọi Cloudinary với publicId và resourceType', async () => {
    const f = fixture();
    const uploaded = ok(await f.http('post', '/cloudinaries/media').field('folder', f.namespace)
      .attach('file', tinyPng, { filename: 'delete.png', contentType: 'image/png' }));
    const response = ok(await f.http('delete', '/cloudinaries/media').send({ publicId: uploaded.public_id, resourceType: 'image' }));
    expect(response.data?.result ?? response.result).toMatch(/ok|not_found/i);
  });

  it('IT-QST004-04: Media URL được lưu cùng đề và trả lại ở đúng phần, nhóm', async () => {
    const f = fixture(); const set = await f.set(); const body = createExamBody(set.examSetId, `${f.namespace}-media`, 1);
    const partUrl = `https://media.invalid/${f.namespace}-part.png`;
    const groupUrl = `https://media.invalid/${f.namespace}-group.mp3`;
    body.parsedJson.parts[0].mediaPlaceholders = [partUrl];
    body.parsedJson.parts[0].questionGroups[0].mediaPlaceholders = [groupUrl];
    const created = ok(await f.http('post', examApi).send(body)); f.examIds.push(created.examId);
    const part = await f.db.part.findFirstOrThrow({ where: { examId: created.examId } });
    const group = await f.db.questionGroup.findFirstOrThrow({ where: { partId: part.partId } });
    expect(part.mediaUrls).toEqual([partUrl]);
    expect(group.mediaUrls).toEqual([groupUrl]);
    const detail = ok(await (await f.http('get', `${examApi}/${created.examId}/detail`)));
    expect(detail.parts[0].mediaUrls).toEqual([partUrl]);
    expect(detail.parts[0].questionGroup[0].mediaUrls).toEqual([groupUrl]);
    f.questionIds.push(...detail.parts.flatMap((p: any) => p.questionGroup.flatMap((g: any) => g.questions.map((q: any) => q.questionId))));
  });

  const cloudFault = process.env.QST_CLOUDINARY_FAULT === 'yes' ? it : it.skip;
  cloudFault('IT-QST004-05: Lỗi dịch vụ Cloudinary được trả về, không báo upload thành công', async () => {
    const f = fixture();
    const response = await f.http('post', '/cloudinaries/media').field('folder', f.namespace)
      .attach('file', Buffer.from('invalid-image-data'), { filename: 'broken.png', contentType: 'image/png' });
    denied(response);
  }, 60000);

  cloudFault('IT-QST004-06: Không xóa media đang được đề thi tham chiếu', async () => {
    const f = fixture(); const set = await f.set(); const body = createExamBody(set.examSetId, `${f.namespace}-referenced-media`, 1);
    const uploaded = ok(await f.http('post', '/cloudinaries/media').field('folder', f.namespace)
      .attach('file', tinyPng, { filename: 'referenced.png', contentType: 'image/png' }));
    const dto={publicId:uploaded.public_id,resourceType:'image'};
    let partId:string|undefined, deleted=false;
    try {
      const created = ok(await f.http('post', examApi).send(body)); f.examIds.push(created.examId);
      const part = await f.db.part.findFirstOrThrow({ where: { examId: created.examId } });
      partId=part.partId;
      const questions=await f.db.question.findMany({where:{group:{part:{examId:created.examId}}},select:{questionId:true}});
      f.questionIds.push(...questions.map(q=>q.questionId));
      await f.db.part.update({ where: { partId }, data: { mediaUrls: [uploaded.secure_url] } });
      const response = await f.http('delete', '/cloudinaries/media').send(dto);
      denied(response);
      expect(response.status).toBeLessThan(500);
      expect(await f.db.part.findUniqueOrThrow({ where: { partId } })).toMatchObject({ mediaUrls: [uploaded.secure_url] });
      // Positive control: removal of the reference makes the same asset deletable.
      await f.db.part.update({where:{partId},data:{mediaUrls:[]}});
      const removal=ok(await f.http('delete','/cloudinaries/media').send(dto));
      expect(removal.data?.result??removal.result).toBe('ok');
      deleted=true;
    } finally {
      if(partId)await f.db.part.update({where:{partId},data:{mediaUrls:[]}});
      if(!deleted)await f.http('delete','/cloudinaries/media').send(dto).catch(()=>undefined);
    }
  }, 60000);
});
